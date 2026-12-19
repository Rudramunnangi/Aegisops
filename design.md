# AegisOps — Design System (Command Center GUI)

This document defines the visual system for the AegisOps incident-response dashboard. The UI is optimized for **high-density SRE observability** and **stage/projector readability** (16:9, high contrast, no clutter).

---

## 1. Design Principles

- **Projector-first clarity.** High-contrast semantic colors, large confidence hero, generous spacing, and no thin low-contrast text for critical states.
- **Obsidian + glass.** Deep canvas with frosted-glass panels for depth without heavy borders.
- **Signal over decoration.** Motion communicates state (incident pulse, memory recall, alert cascade, step transitions).
- **Deterministic calm.** The 4-step story is always visible; the map and confidence score anchor attention.

---

## 2. Color Tokens

### Base / Surface

| Token | Value | Usage |
|---|---|---|
| `--bg-canvas` | `#09090B` | App canvas / body background |
| `--bg-surface` | `rgba(24, 24, 27, 0.65)` | Frosted-glass panels (`.glass-panel`) |
| `--bg-surface-solid` | `#18181B` | Solid fallback / elevated elements |
| `--bg-elevated` | `rgba(39, 39, 42, 0.7)` | Hover/elevated surfaces |
| `--border-subtle` | `rgba(255, 255, 255, 0.08)` | Default panel/card border |
| `--border-strong` | `rgba(255, 255, 255, 0.16)` | Hover/focus border |

### Text

| Token | Value | Usage |
|---|---|---|
| `--text-primary` | `#FAFAFA` | Primary headings/values |
| `--text-secondary` | `#A1A1AA` | Body copy |
| `--text-muted` | `#71717A` | Labels, helper text |

### Semantic Status (projector-safe)

| Role | Token | Hex / RGBA | Usage |
|---|---|---|---|
| Critical / Outage | `--status-critical` | `#EF4444` | SEV-1, critical nodes, blocked commands, error metrics |
| Critical glow | `--status-critical-glow` | `rgba(239, 68, 68, 0.25)` | Critical node pulse / radial emphasis |
| Warning / Lag | `--status-warning` | `#F59E0B` | SEV-2, degraded nodes, risky actions |
| Warning glow | `--status-warning-glow` | `rgba(245, 158, 11, 0.20)` | Warning pulse |
| Healthy / Remediated | `--status-healthy` | `#10B981` | Healthy/healed nodes, verified fixes, protected fleet |
| Healthy glow | `--status-healthy-glow` | `rgba(16, 185, 129, 0.20)` | Healthy confirmation |
| AI Active / Memory Recall | `--status-ai` | `#06B6D4` | AI/memory accents, recall card, confidence-ready state |
| AI Secondary | `--status-ai-alt` | `#3B82F6` | Primary action buttons, active step accent |
| AI glow | `--status-ai-glow` | `rgba(6, 182, 212, 0.28)` | Confidence radial pulse / recall glow |

### Tailwind usage notes
- The UI uses Tailwind v4 utilities with literal color values for semantic status (e.g. `text-[#EF4444]`, `bg-[#10B981]/10`) to keep status meaning explicit and projector-safe.
- Glass panels use the reusable `.glass-panel` / `.glass-panel-strong` utilities.

---

## 3. Typography

Fonts are loaded via `next/font` in `src/app/layout.tsx` and exposed as CSS variables.

| Role | Family | CSS variable / class | Usage |
|---|---|---|---|
| Headings & metrics | Plus Jakarta Sans | `--font-plus-jakarta`, `.font-display` | Page title, section titles, step labels, confidence value, metric values, primary buttons |
| Body & UI controls | Inter | `--font-inter`, `--font-sans` | Body copy, descriptions, drawer text, general UI |
| Logs / codes / timestamps | JetBrains Mono | `--font-jetbrains-mono`, `font-mono` | Alert timestamps, severity badges, log blocks, commands, node IDs, telemetry labels |

### Type scale (practical)

| Element | Size / weight | Tracking | Notes |
|---|---:|---|---|
| Workspace title | 15–16px / 600 | -0.02em | Plus Jakarta Sans |
| Panel headline (diagnosis) | 22px / 600 | -0.02em | Anchors the right panel |
| Section title | 13px / 600 | -0.01em | Card headers |
| Body | 11–12px / 400–500 | normal | Inter, relaxed line-height |
| Metric value | 18px (tiles), 30px (confidence hero) / 600–700 | -0.02 to -0.03em | `tabular-nums` |
| Micro labels | 9–10px / 500–600 | 0.16–0.22em uppercase | Mono for telemetry/status labels |
| Code/logs | 10px / 400 | normal | JetBrains Mono |

---

## 4. Layout & Grid (Projector-Ready)

### Canvas
- App shell: `h-screen w-screen overflow-hidden` (no page scroll on desktop).
- Base canvas: `#09090B` with subtle radial ambient glow (`body::before`).

### Structure
1. **Header (fixed height):** brand + live simulation badge + `How It Works` + `Reset Demo`.
2. **Story Stepper (prominent):** 4-step bar (`Day 1 Outage Detected → Diagnose & Approve → Repeat Incident Blocked → Proactive Fleet Scan`) with Previous/Next controls. Always visible.
3. **Command-center bento grid (main):**
   - Desktop (`lg`, >=1024px): 12-column grid, full available height.
   - **Left (col-span-5):** Interactive System Map (top) + Live Alerts (bottom, flexible).
   - **Right (col-span-7):** AI Diagnosis & Hindsight Memory panel (confidence hero at top, scrollable content, sticky action footer).
   - Mobile/tablet: stacks vertically with scroll.

### Density / 16:9 rules
- Target: no clipping at common 16:9 widths (1366×768, 1440×900, 1920×1080).
- Map card fixed to a stable height (`~360px`) to keep the topology readable.
- Alerts and diagnosis content use internal `overflow-y-auto` instead of pushing the page.
- Text uses `truncate`, `line-clamp`, `break-words`, and `tabular-nums` to prevent layout jitter/overflow.
- Node drawer overlays from the right (`max-w-md`) with backdrop blur; does not reflow the grid.

### Glass panel recipe
```css
.glass-panel {
  background: rgba(24, 24, 27, 0.65);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.4),
    0 8px 24px rgba(0, 0, 0, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.04);
}
```

---

## 5. Motion & Animation

### Motion tokens
| Token | Value | Usage |
|---|---|---|
| `--ease-standard` | `cubic-bezier(0.4, 0, 0.2, 1)` | Standard UI transitions |
| `--duration-standard` | `300ms` | State transitions / panel toggles / hover |
| `--duration-counter` | `500ms` | Confidence counter roll (ease-out) |

### Signature interactions

1. **Confidence score counter roll (hero).**
   - When `confidence` changes, the number animates to the new value over **500ms** with an **ease-out cubic** curve (`1 - (1-p)^3`).
   - Implemented via `requestAnimationFrame` in `DiagnosisPanel` (`useCountUp`).
   - The ring/progress bar also transitions with `500ms cubic-bezier(0.4, 0, 0.2, 1)`.

2. **Auto-remediation threshold pulse/glow.**
   - Threshold: **90%** (`AUTO_REMEDIATION_THRESHOLD`).
   - When confidence >= 90%, the confidence hero shows a cyan radial pulse (`.animate-confidence-pulse`, 2.4s ease-in-out infinite) and a soft glow ring, signaling memory-backed readiness.

3. **Step/state transitions.**
   - Step content enters with `.animate-step-enter` (300ms, `cubic-bezier(0.4,0,0.2,1)`, fade + 6px upward settle).
   - Stepper buttons, action buttons, and toggles use `transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]`.

4. **System map live signals.**
   - Critical nodes: `.animate-node-pulse-critical` (red glow pulse).
   - Degraded nodes: `.animate-node-pulse-warning` (amber glow pulse).
   - Active incident nodes show a pinging status dot (Tailwind `animate-ping`) for immediate projector visibility.
   - Connection flow: dashed line `dashFlow` animation + two directional particles (`animateMotion`) per edge; speed increases for unhealthy edges.

5. **Live alert cascade stagger.**
   - Alert cards use `.animate-alert-in` (fade + slide from left, 360ms, cubic-bezier).
   - Stagger: `animationDelay = index * 90ms` to make the domino effect (Redis saturation → ECONNRESET → 504/lag) read sequentially.

### Accessibility
- `prefers-reduced-motion: reduce` collapses animations/transitions to near-instant durations.

---

## 6. Component Map

| Component | Role |
|---|---|
| `Workbench.tsx` | State orchestrator + bento layout (logic unchanged) |
| `DemoStepper.tsx` | Prominent 4-step story navigation |
| `SystemMap.tsx` | Interactive topology, health pulses, directional flow |
| `AlertStream.tsx` | Live alert feed with staggered cascade |
| `DiagnosisPanel.tsx` | Confidence hero, diagnosis cards, memory/fleet actions |
| `NodeDrawer.tsx` | Node detail overlay (plain-English + technical) |
| `ErrorBoundary.tsx` | Section-level recovery card |

---

## 7. Implementation Notes

- No backend/API/data-structure changes were made for the redesign.
- Semantic palette is consistent across map, alerts, diagnosis badges, and confidence meter.
- The confidence meter uses local component state + rAF only; it does not alter demo state logic. 
- All transitions favor the standard easing curve for a crisp, "command center" feel.