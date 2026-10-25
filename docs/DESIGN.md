# System Revamp v2.0 — Visual Design System & Design Tokens Specification

This document defines the authoritative visual language, color tokens, layout grid, typography, and styling specifications for System Revamp v2.0 across the Central Fleet Server, React Admin Console (`frontend/`), and Desktop Application (`desktop/`).

---

## 1. Visual Philosophy & Direction

- **Calm, Friendly-Professional, and Modern**: Designed specifically for enterprise fleet engineers, university lab sysadmins, and IT security auditors managing thousands of endpoints.
- **Zero Hard Edges**: Every interactive component, container, input, table, badge, and tooltip has `border-radius > 0`. No harsh 0px square corners, no brutalist 1px black borders, no loud neons or aggressive glows.
- **Tonal Separation over Heavy Borders**: Structural elements separate cleanly through subtle surface tone shifts, spacious 4px grid rhythm, and soft, navy-tinted diffuse shadows rather than dark dividing lines.
- **Multi-Theme Parity**: Rigorously tuned for both **Dark Mode** (low-fatigue operations centers) and **Light Mode** (high ambient-light lab visibility).
- **Redundant Status Encoding**: Saturated color is strictly reserved for status semantics, and **never used alone** (always paired with unambiguous Lucide React icons and textual labels to comply with WCAG AA).
- **Honest Data Provenance**: Design never synthesizes or masks missing telemetry. Every state clearly indicates its lineage, timestamp, and staleness.

---

## 2. Color System & Design Tokens

Defined exclusively as CSS custom properties in `tokens.css`. No inline hex colors exist in component code.

### 2.1 Core Neutrals & Slate Architecture

| Token | Light Mode Value | Dark Mode Value | Usage |
|---|---|---|---|
| `--bg-base` | `#F8FAFC` (Slate 50) | `#0B0F17` (Deep Obsidian) | Root page canvas |
| `--bg-surface` | `#FFFFFF` | `#111827` (Gray 900) | Cards, panels, sidebars, tables |
| `--bg-surface-elevated` | `#F1F5F9` (Slate 100) | `#1F2937` (Gray 800) | Drawers, modals, popovers |
| `--bg-surface-hover` | `#E2E8F0` (Slate 200) | `#374151` (Gray 700) | Table row hover, menu item hover |
| `--border-subtle` | `#E2E8F0` (Slate 200) | `#1E293B` (Slate 800) | 1px data boundaries & dividers |
| `--border-strong` | `#CBD5E1` (Slate 300) | `#334155` (Slate 700) | Active inputs, selected cards |
| `--text-primary` | `#0F172A` (Slate 900) | `#F8FAFC` (Slate 50) | Primary headers, values, active labels |
| `--text-secondary` | `#475569` (Slate 600) | `#94A3B8` (Slate 400) | Descriptions, table headers, metadata |
| `--text-muted` | `#94A3B8` (Slate 400) | `#64748B` (Slate 500) | Disabled elements, placeholders |

### 2.2 Navy Blue (Structural Anchor)
Navy provides the visual anchor for headers, sidebars, and dark-mode elevation. **Navy is structural and never signals state.**

| Token | Hex | Role |
|:---|:---|:---|
| `--navy-950` | `#071426` | Deep base background in Dark Mode |
| `--navy-900` | `#0B1F3A` | Primary card and surface background in Dark Mode; text heading in Light Mode |
| `--navy-800` | `#12305A` | Elevated surface, hover states in Dark Mode |
| `--navy-700` | `#1B4373` | Active tab and border emphasis |
| `--navy-600` | `#255896` | Subtle accents and brand badges |

### 2.3 Interactive Accents & Focus
Cyan and Indigo serve as the primary interactive accents, active navigation indicators, focus rings, and action buttons.

| Token | Hex / Value | Role |
|:---|:---|:---|
| `--cyan-300` | `#67E8F9` | Hover text and high-contrast dark accents |
| `--cyan-400` | `#22D3EE` | Primary button & active link in Dark Mode |
| `--cyan-500` | `#06B6D4` | Primary hover accent |
| `--cyan-600` | `#0891B2` | Accessible primary button & link in Light Mode (4.5:1 contrast) |
| `--cyan-700` | `#0E7490` | Active press state in Light Mode |
| `--accent-primary` | `#06B6D4` / `#4F46E5` | Active brand focus ring, primary action control |
| `--accent-hover` | `#0891B2` / `#4338CA` | Hover action button state |
| `--accent-subtle` | `rgba(6, 182, 212, 0.12)` | Active tab pill background |

### 2.4 Semantic Status Scale

| Status Level | Base Hue | Badge BG (Light) | Badge Border / Text (Light) | Badge BG (Dark) | Badge Text (Dark) | Meaning & Trigger |
|---|---|---|---|---|---|---|
| **Critical** | Crimson Red | `#FEF2F2` | `#DC2626` | `#450A0A` | `#FCA5A5` | CVSS $\ge 7.0$, Major version jump $\ge 2$, known active malware |
| **High** | Burnt Orange | `#FFF7ED` | `#EA580C` | `#431407` | `#FDBA74` | Major jump = 1, deprecated library, unsigned execution |
| **Medium** | Warm Amber | `#FFFBEB` | `#D97706` | `#451A03` | `#FCD34D` | Minor version drift, optional driver updates |
| **Low / OK** | Emerald Green | `#F0FDF4` | `#16A34A` | `#052E16` | `#86EFAC` | Patch drift, fully compliant, signed & validated |
| **Offline / Unknown** | Neutral Gray | `#F1F5F9` | `#64748B` | `#1E293B` | `#94A3B8` | Agent heartbeat timed out, unparsable metadata |

---

## 3. Geometry & Radii Tokens

**Rule: Nothing has a 0px border radius.** Even scrollbars, tooltips, chart bars, and table containers feature rounded corners.

| Semantic Token | Radius Value | Applied Elements |
|:---|:---|:---|
| `--radius-xs` | `8px` | Micro tags, nested indicators |
| `--radius-chip` / `--radius-input` | `10px` | Text inputs, dropdown selects, monospace tags, filter chips |
| `--radius-button` / `--radius-container` | `14px` | Buttons, action controls, data table wrappers, timeline cards |
| `--radius-card` / `--radius-modal` | `20px` | KPI tiles, summary panels, slide-out drawer corners, modal dialogs |
| `--radius-dock` / `--radius-drawer` | `24px` | Outer inspection drawers, bottom action docks |
| `--radius-pill` | `9999px` | Status badges, risk badges, toggles, filter pills, scrollbar thumbs |

---

## 4. Elevation & Navy-Tinted Shadows

Rather than generic black drop shadows, shadows are tinted with deep navy (`rgba(11, 31, 58, ...)`) with generous blur and low vertical displacement:

- `--shadow-sm`: `0 2px 8px -2px rgba(11, 31, 58, 0.06)` — Standard cards & KPI tiles.
- `--shadow-md`: `0 8px 24px -4px rgba(11, 31, 58, 0.08)` — Elevated panels & hover states.
- `--shadow-lg`: `0 16px 36px -6px rgba(11, 31, 58, 0.12)` — Modals & dropdown menus.
- `--shadow-drawer`: `-12px 0 40px rgba(7, 20, 38, 0.16)` — Slide-out inspection drawer.
- `--shadow-modal`: `0 24px 48px -12px rgba(7, 20, 38, 0.22)` — Confirmation and setup modals.

---

## 5. Typography Scale & Hierarchy

All body and UI text uses system sans-serif (`Inter`, `-apple-system`, `BlinkMacSystemFont`), while code, hashes, versions, CVE IDs, and IPs strictly use `JetBrains Mono` / `Courier New`.

- **Numeric Tabularity:** `font-variant-numeric: tabular-nums` applied globally to ensure numerical columns, metrics, and timestamps remain perfectly aligned during live updates.
- **Type Scale:**
  - `12px` (`0.75rem`) — Micro badges, table header captions, sparkline bounds
  - `13px` (`0.8125rem`) — Dense table body, meta tags, timestamps
  - `14px` (`0.875rem`) — Standard body, form inputs, button labels, drawer copy
  - `16px` (`1.0rem`) — Card headings, sub-navigation titles, modal headers
  - `20px` (`1.25rem`) — Screen titles, modal primary headlines
  - `28px` (`1.75rem`) — KPI hero counters and metric totals

---

## 6. Density & Layout Grid

- **Spacing Rhythm:** 4px base multiplier (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`).
- **Table Density Settings:**
  - `Compact Mode`: 32px row height, 6px cell padding, optimal for scanning >50 rows on 1080p.
  - `Comfortable Mode`: 40px row height, 10px cell padding, standard ergonomic spacing.
- **Presentation Mode:** Adds +10% scaling, hides tertiary subtitles, emphasizes delta badge animations for video demos and projection in operations centers.

---

## 7. Motion & Accessibility (WCAG AA)

- **Transitions:** Capped at `150ms-240ms` with fluid cubic-bezier easing (`cubic-bezier(0.16, 1, 0.3, 1)`).
- **Reduced Motion:** Strict `@media (prefers-reduced-motion: reduce)` override disabling all layout shifts and animations.
- **Focus Indicators:** Visible 2px focus ring (`2px solid var(--accent-primary)`) with a `2px` offset on all keyboard interactive controls.
- **Contrast Ratios:** Contrast exceeds `4.5:1` for standard text and `3:1` for UI components across both light and dark themes.

---

## 8. Shared Component Set

All shared components reside in `frontend/src/components/common/` and strictly consume `tokens.css`:

1. **`StatusBadge`**: Pill badge indicating device, command, or agent state (`online`, `offline`, `running`, `failed`, `warning`). Features Lucide icon + label.
2. **`RiskBadge`**: Graded intensity pill badge (`LOW` = emerald, `MEDIUM` = cyan, `HIGH` = outlined coral, `CRITICAL` = filled coral). Includes tabular score in parentheses if CVSS is available.
3. **`KpiTile`**: 20px rounded summary tile displaying metric value, delta indicator, sparkline, and honest provenance source tooltip.
4. **`DataTable`**: 14px rounded table wrapper, 40px comfortable row height, sorting indicators, selectable checkboxes, pagination, and honest empty/skeleton states.
5. **`FilterBar`**: 14px container with 10px search bar, dynamic dropdown filters, record counters, and reset button.
6. **`Drawer`**: Slide-out inspection drawer with 20px rounded leading edge, backdrop blur, and escape key listener.
7. **`ConfirmDialog`**: 20px rounded modal requiring explicit admin approval for staged rollouts, driver fixes, and destructive operations.
8. **`PipelineStepper`**: Multi-phase stepper displaying staged remediation progress (`Targets` → `Dry-Run` → `Approval` → `Rollout` → `Results`).
9. **`LogViewer`**: Monospace console viewer with log level filtering (`ALL`, `ERROR`, `WARN`, `INFO`), text search, auto-scroll toggle, and copy-all action.
10. **`CodeBlock`**: Formatted syntax block with one-click copy button for PowerShell enrollment commands, silent MSI scripts, and diff views.
11. **`CopyField`**: Truncated monospace field for GUIDs and hashes with instant copy feedback.
12. **`EmptyState`**: Polite, friendly-professional empty state with Lucide icon, explanatory description, and primary call-to-action button.
13. **`Skeleton` & `TableSkeleton`**: Smooth animated placeholder boxes in slate grey tones (`10px` radius) during async fetch.

---

## 9. Do's and Don'ts

| Do | Don't |
|:---|:---|
| **Do** use `var(--radius-*)` tokens for all geometry. | **Don't** use `border-radius: 0` or sharp corners anywhere. |
| **Do** use Lucide React icons at consistent 2px stroke. | **Don't** use emoji icons in the UI. |
| **Do** show honest empty states when no telemetry is collected. | **Don't** display fake or plausible-looking placeholder data. |
| **Do** reserve warm coral/amber strictly for High/Critical risks. | **Don't** use red or orange for decorative buttons or neutral cards. |
| **Do** include an icon and a text label on every badge. | **Don't** rely on color alone to convey state (violates WCAG AA). |
| **Do** enable tabular numerals on all metrics and versions. | **Don't** allow layout shift when polling data updates. |
