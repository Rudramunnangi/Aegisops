# AegisOps — 60-Second Demo Script & Judge Choreography

> **Word-for-word voiceover script + click-by-click choreography**  
> Built for HackwithHyderabad 4.0 live presentation and demo video.

---

## Demo Overview

| Metric | Target |
|--------|--------|
| **Total Time** | 60 seconds |
| **Steps** | 4 (click any step card, or use Previous / Next arrows) |
| **Narrative Arc** | Cold Start → Learn → Recall → Proactive |
| **Key Visual Moments** | Critical nodes pulse red on the system map, confidence jumps 42% → 94% → 99%, the glowing **Hindsight Memory Recalled** card appears at Day 14, p99 drops 3,890ms → 42ms, every node turns green after the fleet patch |

**One-line pitch:** AegisOps turns a noisy payment outage into one clear root cause, asks a human to approve the fix once, remembers the lesson, blocks dangerous repeat commands, and patches the rest of the fleet before the next crash.

---

## Voiceover Script (60 Seconds)

### 0:00–0:07 — Hook & Context
> "Meet AegisOps — a self-healing AI incident agent for FinVault Payments. No login, no API keys, no setup. It opens straight onto a live payment outage with a plain-English system map, alert stream, and AI diagnosis panel."

### 0:07–0:17 — Step 1: Outage Detected (Day 1, Cold Start)
> "Day 1, 09:00 UTC. Checkout is failing during the flash sale — p99 latency 4,280 milliseconds, 31.2% errors. On the map, CheckoutService and the Redis session pool pulse red, and PaymentWorker is amber because it shares the same pool. Confidence is only 42% — Hindsight has no matching memory yet. The AI is honest about what it doesn't know."

### 0:17–0:30 — Step 2: Diagnose & Approve (Human-Gated Memory)
> "Step 2 reveals the root cause: the Redis connection pool ran out of headroom and had no hard timeouts. **What NOT to Do** shows two traps that made things worse — flushing Redis wiped 1,847 live carts, and a blind restart re-exhausted the pool in 40 seconds. **Proven Fix** surfaces runbook RB-07. A human clicks **Approve & Save to Hindsight Memory** — confidence jumps to 94%, and the lesson is written to memory."

### 0:30–0:46 — Step 3: Repeat Incident Blocked (Day 14, Learned Recall)
> "Day 14. PaymentWorker now throws ECONNRESET — a different service with a different error. AegisOps recognizes it instantly: **Hindsight Memory Recalled — Day 1 match, 98% similarity, 94% confidence**. The dangerous command is blocked automatically, and RB-07 is selected. Click **Auto-Apply Verified Fix** — PaymentWorker and Redis heal on the map, p99 drops from 3,890 milliseconds to 42, and confidence reaches 99%."

### 0:46–0:54 — Step 4: Proactive Fleet Scan
> "No outage yet. Hindsight's cross-incident pattern spots LedgerSync still running the old Redis settings. The **Proactive Fleet Scan** card flags one service vulnerable, three protected. Click **Patch Vulnerable Services** — LedgerSync is patched in 38 seconds, every node on the map is green, and confidence hits 99%. The next outage never happens."

### 0:54–1:00 — Bonus Interactions & Close
> "Click any node — like LedgerSync — for a plain-English detail drawer. Hit **How It Works** for the three-sentence version. And **Reset Demo** puts the whole story back at Day 1, ready to run again."

---

## Click-by-Click Choreography

### Pre-Demo Setup (30 seconds before)
1. Open `http://localhost:3000` in Chrome (1920×1080, 100% zoom)
2. Confirm the page opens directly on **Step 1 · Outage Detected** (no login wall)
3. Confirm the header shows `AegisOps — Self-Healing AI Incident Agent` and the badge `Demo Workspace • Live Simulation`
4. Confirm the system map shows 3 service cards on top, 2 dependency cards below, and animated dashed traffic lines
5. Confirm the **Live Alert Stream** lists 4 signals
6. Position the mouse near the **Diagnose & Approve** step card

---

### Step 1: Outage Detected — Day 1, Cold Start (0:00–0:14)

| Time | Action | Visual Cue |
|------|--------|------------|
| 0:00 | Open the page | Step 1 is already active; panel headline: **"Checkout is failing during the flash sale"** |
| 0:02 | Watch the system map | `CheckoutService` and `redis-session-pool` are critical (pulsing red); `PaymentWorker` is amber; `LedgerSync` and `PG Cluster` are green |
| 0:04 | Watch the confidence pill | **42%** in rose with note: "Cold start — no matching incident in Hindsight yet" |
| 0:06 | Watch the metric tiles | p99 **4,280ms** · Error rate **31.2%** · Throughput **12,400 rps** |
| 0:08 | Point at **What Broke** | Badges: `SEV-1` · `Connection pool exhaustion` · `Preliminary • cold start`; expand **Technical detail** if judges want depth |
| 0:10 | Point at **What NOT to Do** | Empty state: "No failed attempts in memory yet" — shows a true cold start |
| 0:12 | Point at **Proven Fix** | Locked state: "Fix candidate is being prepared" with a **Review diagnosis** button |
| 0:14 | **Advance** | Click the **Diagnose & Approve** step card, or the footer button **Review Diagnosis** |

---

### Step 2: Diagnose & Approve — Human-Gated Memory (0:14–0:30)

| Time | Action | Visual Cue |
|------|--------|------------|
| 0:14 | Click **Diagnose & Approve** | Active step card gets a violet glow; alert `alert-001` stays selected |
| 0:16 | Watch the header | Headline: **"Root cause confirmed — approve the fix to teach Hindsight"**; confidence **88%** (amber) |
| 0:18 | Watch the system map | Health is unchanged — nothing is fixed until a human approves |
| 0:20 | Point at **What Broke** | Preliminary badge is gone; plain-English root cause + affected services (`CheckoutService`, `PaymentWorker`) and shared dependency `redis-session-pool` |
| 0:22 | Point at **What NOT to Do** | Two red rows: `redis-cli FLUSHALL` (TRIED & FAILED • "Attempted today at 09:07 UTC") and `kubectl rollout restart deployment/checkout-service` (TRIED & FAILED • "Seen in INC-2026-02") |
| 0:24 | Point at **Proven Fix** | `RB-07 · Redis Connection Pool Tuning & Graceful Degradation`, **Verified**, 5 steps; click **View command** on any step to reveal the CLI |
| 0:26 | **Click "Approve & Save to Hindsight Memory"** (card or footer) | Button is replaced by **Verified & Saved in Memory** |
| 0:28 | Watch the header update | Confidence jumps to **94%** (emerald); memory count **3 → 4**; note: "Day 1 lesson saved. Pattern is ready for future recall." |
| 0:29 | Watch the footer | Shows **Verified & Saved** and **Next: Day 14** |
| 0:30 | **Advance** | Click **Next: Day 14** in the footer, or the **Repeat Incident Blocked** step card |

---

### Step 3: Repeat Incident Blocked — Day 14, Learned Recall (0:30–0:46)

| Time | Action | Visual Cue |
|------|--------|------------|
| 0:30 | Click **Repeat Incident Blocked** | Alert stream highlights **ECONNRESET Cascade** (`PaymentWorker`, 16:30:11 UTC) |
| 0:31 | Watch the header | Headline: **"A new incident, instantly recognized from Day 1"**; confidence **94%**; note cites **98% similarity** to Day 1 |
| 0:33 | Watch the system map | `PaymentWorker` and `redis-session-pool` pulse red; `LedgerSync` is amber (at risk); `CheckoutService` is healthy |
| 0:35 | Point at the glowing card | **Hindsight Memory Recalled** · `Day 1 match • 14 days ago` · **98% match** |
| 0:37 | Read the two columns | Left (red): **Dangerous command blocked** — `redis-cli FLUSHALL / blind restart`. Right (green): **Safe fix auto-selected** — `RB-07 — Redis pool tuning + graceful timeouts`. Note: "Confidence 42% → 94%" |
| 0:39 | Point at **What NOT to Do** | Both bad commands now carry **BLOCKED BY MEMORY** badges; `redis-cli FLUSHALL` source: `INC-2026-03 • Day 1` |
| 0:41 | Watch the metric tiles | p99 **3,890ms** · Error rate **27.8%** · Throughput **8,900 rps** |
| 0:42 | **Click "Auto-Apply Verified Fix"** (card or footer) | Card button becomes **Fix applied — p99 dropped to 42ms** |
| 0:43 | Watch the system map heal | `PaymentWorker` and `redis-session-pool` turn **Healed** (glowing emerald); `LedgerSync` returns to healthy |
| 0:44 | Watch the header update | p99 drops to **42ms**, error rate to **0.01%**, confidence jumps to **99%** |
| 0:45 | Watch the recall card | Right column switches to **Safe fix applied** |
| 0:46 | **Advance** | Click **Next: Fleet Scan** in the footer, or the **Proactive Fleet Scan** step card |

---

### Step 4: Proactive Fleet Scan — Patch Before the Crash (0:46–0:56)

| Time | Action | Visual Cue |
|------|--------|------------|
| 0:46 | Click **Proactive Fleet Scan** | Alert stream highlights **Replication Lag Spike** (`LedgerSync`, 16:35:11 UTC); no outage has occurred |
| 0:47 | Watch the header | Headline: **"Hindsight found the next outage before it happened"**; confidence **96%**; memory count **5**; metrics are calm (p99 55ms, error rate 0.00%) |
| 0:48 | Watch the system map | Only `LedgerSync` is amber (degraded / at risk); `PaymentWorker` stays **Healed**; everything else is healthy |
| 0:49 | Point at the fleet card | **Proactive Fleet Scan** — badge **Action needed**, "1 service still vulnerable" |
| 0:50 | Read the list | `LedgerSync` — **Vulnerable** — "Still runs the old Redis pool: maxTotal=200, no connect or socket timeout." `CheckoutService`, `PaymentWorker`, `redis-session-pool` — **Protected** |
| 0:51 | **Click "Patch Vulnerable Services"** | Card button becomes **Fleet protected — LedgerSync patched in 38s**; badge switches to **Fleet safe** |
| 0:53 | Watch the system map | `LedgerSync` turns **Healed** (glowing emerald); every node is now green |
| 0:54 | Watch the header + footer | Confidence **99%**; footer shows **Fleet Protected** and "Fleet protected — 0 services at risk. Reset to run it again." |
| 0:55 | Optional: click `LedgerSync` node | Detail drawer opens: Healed, 3,200 rps, "Patched proactively — the old pool config has been replaced and verified." Close with **X**, **Close details**, backdrop click, or `Esc` |
| 0:56 | Optional: click **How It Works** | Three-sentence plain-English explainer banner appears under the header; click again or **X** to close |

---

## Reset & Replay

Click **Reset Demo** in the top-right header at any time. It restores Step 1, clears the approved / fix-applied / fleet-patched states, closes the drawer and the How It Works banner, remounts every ErrorBoundary, and scrolls to the top. Use it between judge groups.

---

## Judge Talking Points (If Asked)

### "Why deterministic instead of just an LLM?"
> "The judge-facing 4-step story is fully deterministic so the demo never waits on a network call, never needs an API key, and never crashes. Behind it, `/api/triage` uses the OpenAI SDK against NVIDIA NIM when `NVIDIA_API_KEY` is set, and falls back to a deterministic Zod-validated triage engine otherwise. The UI is the reliable face; the backend is real."

### "How does Hindsight link two different services?"
> "Both CheckoutService and PaymentWorker depend on `redis-session-pool`. When PaymentWorker starts throwing `ECONNRESET`, the Entity Graph channel of recall matches the shared Redis dependency and the failure pattern from Day 1 — 98% similarity — even though the error signature looks different. The recall card shows the blocked command from Day 1 next to the safe fix that worked."

### "What stops bad memories from polluting the system?"
> "Human-gated `retain`. The AI only suggests a fix. An engineer has to click **Approve & Save to Hindsight Memory** in Step 2 (or send `verifiedBy` to `POST /api/memory/retain`). Unverified hypotheses never reach the memory bank, and failed approaches are stored as explicit anti-patterns so recall can block them."

### "How does reflect enable proactive prevention?"
> "`reflect` groups verified experiences by `(category, sharedDependencies)` and synthesizes a rule only when at least two incidents confirm the same pattern. Step 4 is that rule applied to the live topology: LedgerSync depends on `redis-session-pool` but hasn't had an outage yet, so the fleet scan flags its old pool settings before failure."

### "Where is memory actually stored?"
> "In local mode, `src/lib/hindsight.ts` reads and writes `data/memory-store.json` and seeds it with two verified historical experiences plus the world-topology snapshot. Set `HINDSIGHT_API_KEY` and the same `retain` / `recall` / `reflect` calls go to Hindsight Cloud memory bank `finvault-sre-incidents` instead."

### "What is the Band AI integration for?"
> "Three agents — `@TriageLead`, `@MemoryArchivist`, and `@RunbookGuard` — can drive the same backend through `POST /api/band-hook`. `scripts/band-agent-worker.ts` registers them with Band AI, polls for messages, routes each one to the matching action (`alert`, `retain`, `recall`, `reflect`, `execute_runbook`), and posts the result back."

---

## Demo Video Recording Checklist

- [ ] Screen resolution 1920×1080, 60fps
- [ ] Chrome at 100% zoom, DevTools closed, no visible extensions
- [ ] Capture at 1440px width or wider so the map and diagnosis panel sit side by side (below `lg` they stack and scroll)
- [ ] Audio: clear narration, no background noise
- [ ] Show the three confidence states: **42% → 88% → 94% → 99%**
- [ ] Show the map turning from red/amber to all green after Step 3 and again after Step 4
- [ ] End frame: all-green map, **Fleet Protected**, **99%** confidence (hold 2–3 seconds)
- [ ] Record **Reset Demo** at the end so the replay path is visible

---

## Troubleshooting Live Demo

| Issue | Fix |
|-------|-----|
| A section shows a recovery card | Click **Reload Section** on the card; the other sections keep working |
| Need a clean slate for the next judge | Click **Reset Demo** in the header |
| Node drawer is covering content | Press `Esc`, click the backdrop, or click **Close details** |
| The map and diagnosis panel are stacked vertically | Widen the browser window to `lg` (1024px) or wider |
| API testing shows stale memories | Delete `data/memory-store.json`; it is reseeded on the next `/api/memory/state` or `/api/memory/retain` call |
| Triaging without an API key | Expected — `/api/triage` uses the deterministic engine with zero keys |

---

## Backup Plan (If Live Demo Fails)

1. **Pre-recorded 60s video** — play from local file
2. **Four key frames** — Step 1 cold start, Step 2 approved, Step 3 recall card, Step 4 fleet protected
3. **Narrated walkthrough** — use the voiceover script above with the screenshots

---

*Script version 2.0 — matches the dark-slate 4-step demo workspace*  
*Practice target: 58–62 seconds with natural pacing*
