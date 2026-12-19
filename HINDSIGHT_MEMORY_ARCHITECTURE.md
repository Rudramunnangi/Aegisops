# Hindsight Memory Architecture — AegisOps Technical Deep-Dive

> **Copy-paste ready for HackwithHyderabad 4.0 submission form**  
> How human-gated `retain`, 4-way TEMPR `recall`, and `reflect` power AegisOps' learning loop — and how the 4-step dashboard shows it in 60 seconds.

---

## Two Layers, One Story

AegisOps separates the **judge-facing simulation** from the **persistent memory engine**:

| Layer | File(s) | Role |
|-------|---------|------|
| **Demo workspace** | `src/data/demo.ts`, `src/components/*` | Deterministic, zero-network 4-step state machine. Every step, node health state, alert, runbook, recall card, and fleet scan result is a static constant. Never waits on an API key and never crashes. |
| **Memory engine** | `src/lib/hindsight.ts`, `src/app/api/memory/*` | Real `retain` / `recall` / `reflect` implementation used by `/api/memory/*`, `/api/triage`, and `/api/band-hook`. |

In the dashboard, the **memory count** pill and **recall card** are driven by the deterministic demo state (`3 → 4 → 5` memories; 94% confidence after approval; 98% similarity at Day 14). The backend engine exposes the same primitives for live integrations and API testing.

---

## Memory Engine Modes

`src/lib/hindsight.ts` runs in one of two modes:

1. **Local Persistence Mode** (default, zero-config) — JSON store at `data/memory-store.json`, created on first use. Full `retain` / `recall` / `reflect` semantics, seeded with verified history.
2. **Hindsight Cloud Mode** (when `HINDSIGHT_API_KEY` is set) — calls `https://api.hindsight.vectorize.io` targeting memory bank `finvault-sre-incidents`.

Both modes share the same TypeScript interface (`hindsightRetain`, `hindsightRecall`, `hindsightReflect`, `getHindsightState`), so adding the key switches modes without touching callers.

| Environment variable | Effect |
|----------------------|--------|
| `HINDSIGHT_API_KEY` | Switches `hindsight.ts` from `data/memory-store.json` to Hindsight Cloud |
| `NVIDIA_API_KEY` | Enables LLM triage in `/api/triage` via NVIDIA NIM (`nvidia/nemotron-3-ultra-550b-a55b`); otherwise deterministic triage runs |
| `BAND_API_KEY` | Lets `scripts/band-agent-worker.ts` register and poll Band AI |
| `WORKBENCH_URL` | Callback base URL for the Band worker (default `http://localhost:3000`) |

---

## Primitive 1: `retain` — Human-Gated Memory Commit

### Purpose
Store structured memories **only after explicit engineer verification**. Unverified hypotheses never poison the memory bank.

### Memory Types

| Type | Schema | Use Case |
|------|--------|----------|
| `world` | Service topology, dependencies, SLO thresholds | System architecture snapshots |
| `experience` | Incident diagnosis, failed approaches, verified runbook | Post-mortem records |
| `observation` | Synthesized cross-incident patterns with evidence counts | `reflect` output |

### Human Gating Flow

```text
Incident occurs
      ↓
Triage suggests root cause, blocked commands, and a verified runbook
      ↓
Engineer verifies the diagnosis in the dashboard
      ↓
Engineer clicks "Approve & Save to Hindsight Memory"   (Step 2)
      ↓
POST /api/memory/retain { type: "experience", payload, verifiedBy: "sre-lead@finvault.in" }
      ↓
hindsightRetain() → Hindsight Cloud OR data/memory-store.json
      ↓
Memory stored with verified: true, verifiedBy, verifiedAt
```

A missing `verifiedBy` is rejected with `400` by `/api/memory/retain`. The same gate exists for Band AI: `@MemoryArchivist` cannot retain without a `verifiedBy` value.

### Code Implementation (`src/lib/hindsight.ts`)

```typescript
export async function hindsightRetain(
  memory: Omit<Memory, 'id' | 'createdAt' | 'updatedAt' | 'verified'>,
  verifiedBy: string
): Promise<Memory> {
  const start = performance.now();
  const now = new Date().toISOString();
  const newMemory: Memory = {
    ...memory,
    id: generateId('mem'),
    createdAt: now,
    updatedAt: now,
    verified: true,      // HUMAN GATE: only verified memories persist
    verifiedBy,
    verifiedAt: now,
  };

  if (isCloudMode()) {
    const response = await fetch(`${HINDSIGHT_API_URL}/v1/memory-banks/${MEMORY_BANK}/memories`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getApiKey()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(newMemory),
    });
    if (!response.ok) throw new Error(`Hindsight retain failed: ${response.statusText}`);
  } else {
    const store = readStore();
    store.memories.push(newMemory);
    store.lastRetainAt = now;
    store.operationLatency.retain = Math.round((performance.now() - start) * 100) / 100;
    writeStore(store);
  }
  return newMemory;
}
```

### Anti-Pattern Prevention
- **No auto-retain**: triage output is a suggestion until a human approves it.
- **Failed approaches stored explicitly**: `redis-cli FLUSHALL` is tagged as a failed approach so future recall can block it.
- **Verified runbooks linked to incidents**: `RB-07` is attached to the experience that validated it.

---

## Primitive 2: `recall` — 4-Way TEMPR Retrieval

### Purpose
Retrieve relevant historical memories for an incoming alert and expose **channel-level scores** so it is clear *why* a cross-service memory matched.

### TEMPR Channels

| Channel | Algorithm (local mode) | Weight | What It Captures |
|---------|-----------------------|--------|------------------|
| **Semantic** | Blend of keyword, graph, and temporal signals | 0.4 | Conceptual similarity of root cause descriptions |
| **Keyword BM25** | Token overlap between query and memory text | 0.3 | Exact term overlap (error codes, service names) |
| **Entity Graph** | Shared infrastructure entities | 0.2 | Cross-service links via `redis-session-pool`, `pg-primary-cluster` |
| **Temporal** | Recency decay (30-day half-life) | 0.1 | Recent incidents weighted higher |

### Composite Score

```text
composite = 0.4×semantic + 0.3×keyword + 0.2×graph + 0.1×temporal
```

Local recall keeps memories with `composite > 0.15`, sorts by composite score descending, and returns the top `limit` (default 10). An optional `type` filter (`world` / `experience` / `observation`) narrows the pool first.

### Code Implementation (`src/lib/hindsight.ts`)

```typescript
function calculateTEMPRScores(query: string, memory: Memory): TEMPRScores {
  const queryLower = query.toLowerCase();
  const queryWords = queryLower.split(/\s+/).filter((w) => w.length > 2);
  const memoryText = JSON.stringify(memory).toLowerCase();
  const memoryWords = memoryText.split(/\s+/).filter((w) => w.length > 2);

  // Keyword overlap
  const commonWords = queryWords.filter((w) => memoryWords.includes(w));
  const keyword = Math.min(1, commonWords.length / Math.max(1, queryWords.length) * 2);

  // Entity graph: shared services / dependencies
  const serviceEntities = ['checkoutservice', 'paymentworker', 'ledgersync', 'redis', 'postgres', 'pg-primary'];
  const queryEntities = serviceEntities.filter((e) => queryLower.includes(e));
  const memoryEntities = serviceEntities.filter((e) => memoryText.includes(e));
  const sharedEntities = queryEntities.filter((e) => memoryEntities.includes(e));
  const graph = Math.min(1, sharedEntities.length / Math.max(1, queryEntities.length) * 1.5);

  // Temporal decay (30-day half-life window)
  const hoursDiff = (Date.now() - new Date(memory.createdAt).getTime()) / (1000 * 60 * 60);
  const temporal = Math.max(0, 1 - hoursDiff / (24 * 30));

  const semantic = (keyword + graph + temporal) / 3;
  const composite = semantic * 0.4 + keyword * 0.3 + graph * 0.2 + temporal * 0.1;

  return { semantic, keyword, graph, temporal, composite };
}
```

### Cross-Service Linking in the Demo (Step 3)

**Day 1**: `INC-2026-03` — CheckoutService 504s from `redis-session-pool` exhaustion. Engineer approves **RB-07**.

**Day 14**: `INC-2026-04` — PaymentWorker throws `ECONNRESET` on the same `redis-session-pool`.

What the dashboard shows in Step 3:
1. A glowing **Hindsight Memory Recalled** card: `Day 1 match • 14 days ago` · **98% match**.
2. **Dangerous command blocked**: `redis-cli FLUSHALL / blind restart` — "Destroyed 1,847 live carts and made recovery three times longer on Day 1."
3. **Safe fix auto-selected**: `RB-07 — Redis pool tuning + graceful timeouts`.
4. Confidence jumps from the cold-start **42%** to **94%** before the fix is applied, then **99%** after.
5. **What NOT to Do** rows switch to **BLOCKED BY MEMORY** badges.

### Recall APIs

- `hindsightRecall(query, { type, limit })` in `src/lib/hindsight.ts`
- `GET /api/memory/recall?query=...&type=experience&limit=5`
- `POST /api/memory/recall` with `{ "query": "...", "type": "experience", "limit": 5 }`
- `POST /api/band-hook` with `{ "agentId": "memory-archivist", "action": "recall", "payload": { "query": "...", "limit": 5 } }`

---

## Primitive 3: `reflect` — Consolidated Pattern Synthesis

### Purpose
Synthesize multi-incident patterns into **permanent SRE rules** with evidence counts.

### Trigger Conditions
- Two or more verified `experience` memories share the same `(category, sharedDependencies)` key.
- Invoked via `hindsightReflect(query, incidentIds)` or `POST /api/memory/reflect`.

### Synthesis Process

```text
Input:  query + incidentIds[]
      ↓
Filter experience memories whose incidentId is in incidentIds
      ↓
Group by `${diagnosis.category}:${diagnosis.sharedDependencies.join(',')}`
      ↓
Pick the group with the highest evidence count
      ↓
If count >= 2:
  synthesizedRule = "Cross-service pattern detected: <pattern>. Confirmed across <N> production incidents."
  verified = true
  confidence = min(1, N / 2)
Else:
  synthesizedRule = "Insufficient evidence for a cross-incident pattern (2+ verified experiences required)."
  verified = false
      ↓
Store as observation memory in data/memory-store.json (or POST to Hindsight Cloud /reflect)
```

### Output: Observation Memory

```json
{
  "id": "obs-1797476912274-hwxrpx4",
  "type": "observation",
  "observation": {
    "pattern": "connection-pool-exhaustion:redis-session-pool",
    "evidenceCount": 2,
    "incidents": ["INC-2026-03", "INC-2026-04"],
    "synthesizedRule": "Cross-service pattern detected: connection-pool-exhaustion:redis-session-pool. Confirmed across 2 production incidents.",
    "confidence": 1
  },
  "createdAt": "2026-03-24T16:45:00.000Z",
  "verified": true,
  "verifiedBy": "aegisops-reflect",
  "verifiedAt": "2026-03-24T16:45:00.000Z"
}
```

### Proactive Fleet Scan in the Demo (Step 4)

The deterministic dashboard mirrors the reflect outcome directly:

1. Hindsight has synthesized the `connection-pool-exhaustion` pattern across two verified incidents (`INC-2026-03`, `INC-2026-04`) at 95% confidence.
2. `LedgerSync` also depends on `redis-session-pool` but still runs `maxTotal=200` with no connect/socket timeout.
3. The **Proactive Fleet Scan** card lists four services: `LedgerSync` **Vulnerable**, `CheckoutService` / `PaymentWorker` / `redis-session-pool` **Protected**.
4. Clicking **Patch Vulnerable Services** patches LedgerSync in 38 seconds, turns its map node green, raises confidence to **99%**, and ends at "Fleet protected — 0 services at risk."

---

## Local Persistence (`data/memory-store.json`)

### Structure

```json
{
  "memories": [
    { "id": "mem-...", "type": "experience", "experience": { "...": "..." }, "verified": true, "verifiedBy": "sre-lead@finvault.in" },
    { "id": "mem-...", "type": "world", "world": { "serviceTopology": [], "connections": [], "sloThresholds": {} }, "verified": true, "verifiedBy": "system" },
    { "id": "obs-...", "type": "observation", "observation": { "...": "..." }, "verified": true, "verifiedBy": "aegisops-reflect" }
  ],
  "lastRetainAt": "2026-03-24T16:45:00.000Z",
  "lastRecallAt": "2026-03-24T16:45:02.000Z",
  "lastReflectAt": "2026-03-24T16:45:04.000Z",
  "operationLatency": { "retain": 1.5, "recall": 0.8, "reflect": 2.1 }
}
```

### Initialization
On the first call to `getHindsightState()`, `hindsightRecall()`, or `hindsightRetain()` in local mode, the store is seeded with:

| Memory | Incident | Category | Shared dependency | Verified runbook |
|--------|----------|----------|-------------------|------------------|
| `experience` | `INC-2026-01` | `lock-contention` | `pg-primary-cluster` | `RB-02` |
| `experience` | `INC-2026-02` | `clock-drift` | — | `RB-05` |
| `world` | — | FinVault topology (3 services, 2 shared dependencies, SLO thresholds) | — | — |

The file is gitignored and regenerated automatically. Delete it to reset local memory.

### Migration to Cloud
Add `HINDSIGHT_API_KEY` to `.env.local` and restart. `isCloudMode()` turns true and every call routes to Hindsight Cloud instead of the local file:

| Operation | Cloud request |
|-----------|---------------|
| `retain` | `POST /v1/memory-banks/finvault-sre-incidents/memories` |
| `recall` | `GET /v1/memory-banks/finvault-sre-incidents/recall?query=...&limit=...` |
| `reflect` | `POST /v1/memory-banks/finvault-sre-incidents/reflect` |

---

## API Surface

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/triage` | `POST` | NVIDIA NIM triage when `NVIDIA_API_KEY` is set, deterministic fallback otherwise |
| `/api/memory/state` | `GET` | Seeded memory bank state, latencies, `cloudMode` flag |
| `/api/memory/retain` | `POST` | Human-gated memory commit (`verifiedBy` required) |
| `/api/memory/recall` | `GET` / `POST` | 4-way TEMPR recall with `query`, optional `type` and `limit` |
| `/api/memory/reflect` | `POST` | Cross-incident pattern synthesis (`query`, `incidentIds[]`) |
| `/api/band-hook` | `GET` / `POST` | Band AI agent actions: `alert`, `retain`, `recall`, `reflect`, `execute_runbook` |

---

## Deterministic Triage Engine (Zero-Groq Backend)

`src/lib/ai-engine.ts`:

- **With `NVIDIA_API_KEY`**: uses the `openai` SDK pointed at `https://integrate.api.nvidia.com/v1` with model `nvidia/nemotron-3-ultra-550b-a55b`, strict JSON output validated by Zod. On any error it falls back to deterministic triage.
- **Without a key** (default): `deterministicTriage(alert)` extracts entities (services, dependencies, error signatures), detects the category (`connection-pool-exhaustion`, `lock-contention`, `clock-drift`, `timeout-cascade`), finds matching historical incidents, collects blocked commands from their failed approaches, selects a verified runbook, and assigns confidence (`0.92` with a prior match, `0.35` on a cold start).

---

## Band AI Integration

### Agents

| Agent | Role | Capabilities |
|-------|------|--------------|
| `@TriageLead` | Incident Triage Lead | `alert_analysis`, `root_cause_hypothesis`, `runbook_recommendation`, `blocking_dangerous_commands` |
| `@MemoryArchivist` | Hindsight Memory Curator | `retain_experience`, `recall_historical`, `reflect_patterns`, `verify_postmortem` |
| `@RunbookGuard` | Runbook Execution Guardian | `execute_verified_runbook`, `monitor_rollback`, `validate_outcome`, `commit_verified_result` |

### Endpoint: `POST /api/band-hook`

```json
{
  "agentId": "triage-lead | memory-archivist | runbook-guard",
  "action": "alert | retain | recall | reflect | execute_runbook",
  "payload": {},
  "timestamp": "2026-03-24T16:45:00.000Z"
}
```

`GET /api/band-hook` returns the registered agents and the action reference.

### Worker: `scripts/band-agent-worker.ts`

- Registers the three agents with Band AI (`BAND_API_KEY` required for live mode; otherwise it logs in local simulation mode).
- Polls Band AI for messages every 5 seconds.
- Routes each message to `/api/band-hook`:
  - `triage-lead` → `action: "alert"` with the alert fields
  - `memory-archivist` → forwards the requested memory action (`retain` / `recall` / `reflect`)
  - `runbook-guard` → `action: "execute_runbook"` with `runbookId`
- Posts the result back to Band AI (`/respond`).
- Run with `npm run band:worker`.

---

## Judging Criteria Mapping

| Criterion | AegisOps Implementation |
|-----------|-------------------------|
| **Hindsight Memory** | Human-gated `retain`, 4-way TEMPR `recall`, pattern-synthesizing `reflect`, local JSON or cloud mode, visible Day 1 → Day 14 recall in the 4-step demo |
| **Zero-Groq AI** | `openai` SDK against NVIDIA NIM when `NVIDIA_API_KEY` is set + Zod-validated deterministic triage fallback; zero API keys required for the demo |
| **Band AI Integration** | Three agents, a dedicated polling worker, and `/api/band-hook` mapping messages to backend actions |
| **UX / Reliability** | Deterministic 4-step workspace, interactive system map, plain-English diagnosis cards, ErrorBoundaries with **Reload Section**, zero hydration risk, clean production build |

---

## Key Differentiators

1. **Human-gated retain** — no auto-pollution; engineers explicitly verify before a memory is committed.
2. **Cross-service recall** — the Day 14 PaymentWorker incident is recognized from the Day 1 CheckoutService memory because both share `redis-session-pool`, shown as a 98% match with the blocked command beside the safe fix.
3. **Reflect → proactive** — synthesized rules flag vulnerable services before an outage (LedgerSync in Step 4).
4. **Zero-key operation** — the full 4-step story runs with no keys, no network calls, and no login.
5. **Crash-resistant by design** — deterministic static data, isolated ErrorBoundaries around every major section, and a route-level fallback.
