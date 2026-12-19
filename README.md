# AegisOps

AegisOps is a Next.js incident-response demo app for SRE teams. It shows how an AI-assisted workflow can diagnose an outage, save an approved fix to memory, recall that fix during a similar future incident, and recommend a proactive fleet patch.

## What this app does

- Shows a 4-step incident demo (Day 1 outage, diagnose and approve, Day 14 repeat incident, proactive fleet scan)
- Displays a scrollable dashboard with incident overview, system map, alerts/logs, and fleet scan
- Connects to Hindsight memory (live cloud/self-hosted) for retain, recall, reflect, and memory state
- Falls back to local JSON memory only when no live Hindsight is configured (explicit fallback mode)
- Includes an AegisOps Copilot chat panel grounded to current dashboard state

## Demo flow

1. Outage Detected (Day 1)
   - CheckoutService incident is detected.
   - AI diagnosis and confidence are shown.

2. Diagnose and Approve
   - Human reviews the root cause and runbook.
   - Approving saves the verified fix to Hindsight memory (retain).

3. Repeat Incident Blocked (Day 14)
   - A similar incident appears.
   - AegisOps recalls the saved memory from Hindsight and shows the safe fix.

4. Proactive Fleet Scan
   - AegisOps reflects on incident patterns and highlights risky services.
   - Patch action in UI is simulated (no real infrastructure changes).

## Tech stack

- Next.js 15 (App Router)
- React 19 + TypeScript
- Tailwind CSS 4
- Hindsight SDK (`@vectorize-io/hindsight-client`)

## Project structure

```text
src/
  app/
    api/
      chat/route.ts
      memory/retain/route.ts
      memory/recall/route.ts
      memory/reflect/route.ts
      memory/state/route.ts
  components/
    Workbench.tsx
    DiagnosisPanel.tsx
    SystemMap.tsx
    AlertStream.tsx
    ChatDrawer.tsx
  lib/
    hindsight.ts
    ai-engine.ts
```

## Setup

1. Install dependencies

```bash
npm install
```

2. Create `.env.local`

```env
# Hindsight (live mode)
HINDSIGHT_API_URL=https://api.hindsight.ai
HINDSIGHT_API_KEY=your_hindsight_api_key
HINDSIGHT_BANK_ID=finvault-sre-incidents

# Optional: enables live AI chat/triage responses (otherwise grounded local mode)
NVIDIA_API_KEY=your_nvidia_api_key
```

Notes:
- If `HINDSIGHT_API_URL` or `HINDSIGHT_API_KEY` is not set for live use, the app uses an explicit local JSON fallback mode.
- Do not commit `.env.local`.

3. Run the app

```bash
npm run dev
```

Open http://localhost:3000

## Build

```bash
npm run build
```

## Important notes

- This is a demo app. The FinVault production system is not connected.
- Fleet patch actions are simulated in the UI.
- Hindsight memory operations (retain/recall/reflect/state) are wired through server-side Next.js API routes.
