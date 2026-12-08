# DESIGN_SYSTEM.md — OmniFluid (Chromatic Fusion)

> **System Name:** OmniFluid — Chromatic Fusion
> **Default Theme:** Chromatic Fusion Dark
> **Parity Theme:** Chromatic Fusion Light
> **Platforms:** Web (`src/`, Tailwind CSS + CSS Variables + React Aria / Radix) & Android (`mobile/lib/core/theme/`)

---

## 1. Design Philosophy

OmniFluid balances **refined dark surfaces**, **editorial typography**, **selective rich colors**, and **intentional whitespace**. It explicitly rejects:
- Childish pastel dashboards or generic SaaS templates.
- Excessive glassmorphism or heavy blur-everywhere surfaces.
- Monochromatic corporate grays or forced cinematic intros.
- Filling every card with a different solid color.

Color is applied purposefully through **illustrations, data visualizations (Apache ECharts), subtle gradients, icons, active highlights, photography, selected controls, and occasional full-color hero surfaces**.

---

## 2. Official Color Palette & Semantic Tokens

### Core Brand & Surface Palette
| Token Name | Hex | Role |
| :--- | :--- | :--- |
| **Obsidian** | `#11131B` | Dark primary canvas background |
| **Graphite** | `#20232F` | Dark elevated card / surface base |
| **Fusion Violet** | `#7265E8` | Primary brand accent, OP AI & OmniStudio highlight |
| **Solar Copper** | `#E99B62` | Warm energy accent, OmniFinance / alerts / active streak |
| **Mineral Teal** | `#268E82` | Positive delta, OmniPlan / OmniTransit / wellness balance |
| **Electric Cobalt** | `#4275D9` | Analytical precision, OmniInsights / OmniMarket / links |
| **Silver Lavender** | `#C9C4E7` | Soft secondary text/highlights in dark, subtle tint in light |
| **Soft Olive** | `#D9DCC7` | Organic neutral accent, editorial tags, OmniMemory warm tone |
| **Pearl** | `#F4F3FA` | Light primary canvas & dark-mode primary ink |

### Semantic Theme Mapping

| Semantic Variable | Chromatic Fusion Dark (Default) | Chromatic Fusion Light |
| :--- | :--- | :--- |
| `--bg-canvas` | `#11131B` (Obsidian) | `#F4F3FA` (Pearl) |
| `--bg-surface` | `#181B25` | `#FFFFFF` |
| `--bg-surface-elevated` | `#20232F` (Graphite) | `#F9F8FD` |
| `--bg-surface-subtle` | `#282C3B` | `#ECEAF6` |
| `--text-primary` | `#F4F3FA` (Pearl) | `#11131B` (Obsidian) |
| `--text-secondary` | `#C9C4E7` (Silver Lavender) | `#4A4D5E` |
| `--text-muted` | `#878B9E` | `#74788C` |
| `--border-default` | `rgba(201, 196, 231, 0.12)` | `rgba(17, 19, 27, 0.10)` |
| `--border-strong` | `rgba(201, 196, 231, 0.24)` | `rgba(17, 19, 27, 0.20)` |
| `--accent-primary` | `#7265E8` (Fusion Violet) | `#5E50D6` |
| `--accent-warm` | `#E99B62` (Solar Copper) | `#D47F42` |
| `--accent-teal` | `#268E82` (Mineral Teal) | `#1E7A6F` |
| `--accent-cobalt` | `#4275D9` (Electric Cobalt) | `#3263C7` |
| `--accent-olive` | `#D9DCC7` (Soft Olive) | `#5F634F` |

---

## 3. Typography (Geist & Manrope)

Subject to font availability and licensing (`next/font/google` on Web, `google_fonts` / bundled `.ttf` on Android):
- **Display & Headings (`--font-display`):** `Manrope` (weights `600`, `700`, `800`), tight tracking (`-0.02em` to `-0.03em`) for editorial hierarchy.
- **UI Body & Controls (`--font-sans`):** `Geist` (weights `400`, `500`, `600`), crisp legibility at `13px–16px`.
- **Tabular Numerals & Code (`--font-mono`):** `Geist Mono` (`font-variant-numeric: tabular-nums`) for all financial totals, temperatures, transit durations, and readiness scores.

---

## 4. Layout, Geometry & Depth

- **Card Corner Radii:** Strictly `12px–18px` (`--radius-sm: 12px`, `--radius-md: 15px`, `--radius-lg: 18px`); pills/avatars use `9999px`.
- **Asymmetric Bento Grid:** 12-column responsive CSS Grid on desktop (`1280px–1920px`), 6-column on tablet, single-column stack on mobile (`360px–640px`).
- **Controlled Depth:** Prefer `1px` hairline borders (`--border-default`) + subtle tonal elevation over heavy drop shadows.
- **Module Visual Personalities (within one system):**
  - **OP AI / OmniStudio:** Fusion Violet + Silver Lavender gradient accents.
  - **OmniCloset / OmniChromatic:** Dynamic dominant-color swatches extracted from the user's actual garments.
  - **OmniFinance / OmniMarket:** Solar Copper + Electric Cobalt precision charts.
  - **OmniPlan / OmniTransit:** Mineral Teal + Soft Olive timeline & route cards.
  - **OmniMemory / OmniInsights:** Soft Olive + Electric Cobalt editorial reading & analytical surfaces.

---

## 5. Accessibility (WCAG 2.2 AA)

- Minimum contrast `4.5:1` for normal text and `3:1` for large text/UI controls in both Dark and Light themes.
- Full keyboard navigation (`Tab`, `Shift+Tab`, `Escape`, arrow keys in menus/tabs) using **React Aria** or **Radix UI** primitives.
- Visible `2px` focus rings (`--accent-primary` offset `2px`) never suppressed.
- Touch targets `>= 44x44px` on mobile and touch viewports.
