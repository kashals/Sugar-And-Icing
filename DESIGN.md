# Sugar & Icing Design System

## Direction

- **Product:** Sugar & Icing is a Kuala Lumpur patisserie in Brickfields (KL Sentral) offering bespoke celebration cakes via WhatsApp consultation and small-batch cupcakes, brownies, fruitcakes, and loaves via Stripe checkout, backed by an internal operations console.
- **Character:** Confident, tactile, unhurried, precise.
- **World:** Drawn from the bakery's studio photography (`public/images/hero/baking.png` and real cake and pastry photos): glazed porcelain white, dusted flour alabaster, dark couverture cocoa ink, brushed steel, and fresh raspberry-bubblegum icing glaze.
- **Moments:**
  1. Storefront (Persuade and Experience mode, `ENERGY 2 / RHYTHM 3 / MOTION 2`): Full-bleed studio photography, database-backed featured treats and custom cakes framed on neutral porcelain surfaces, and the interactive Custom Cake Estimator.
  2. Admin Portal (Operate mode, `ENERGY 1 / RHYTHM 2 / MOTION 1`): Calm, high-density patisserie ledger on neutral alabaster surfaces with aligned tabular numerals, hairline borders, and surgical single-accent charts.
- **Signature Detail (Bubblegum Icing Seal):** Restrained raspberry-bubblegum pink (`#F28397`, matching `public/images/logo/icon-pink.svg`) paired with high-contrast deep mulberry-rose (`#B31B54`, 6.5:1 on white) strictly for active indicators, focal CTAs, chart leads, and keyboard focus rings. Never flood card bodies with pink, never put 4px colored stripes on cards or sidebar items, and never place white text on light `#F28397`.

## Color Tokens (OKLCH)

| Role | Token | OKLCH | Hex Equivalent | Usage |
| --- | --- | --- | --- | --- |
| Canvas | `--color-canvas` | `oklch(0.968 0.011 52)` | `#F6F1EC` | Warm buttercream linen storefront canvas |
| Surface | `--color-surface` | `oklch(0.999 0.002 60)` | `#FFFFFF` | Cards, panels, modals, floating dock |
| Subtle | `--color-subtle` | `oklch(0.945 0.01 52)` | `#EDE7E0` | Muted wells, skeletons, process band |
| Admin Canvas | `--color-admin-bg` | `oklch(0.964 0.006 52)` | `#F4F0EC` | Admin workspace background |
| Espresso | `--color-espresso` | `oklch(0.18 0.016 22)` | `#1B1315` | Footer surface |
| Ink | `--color-ink` | `oklch(0.21 0.018 22)` | `#231A1B` | Primary text and dark actions |
| Ink Secondary | `--color-ink-secondary` | `oklch(0.43 0.014 25)` | `#5C5052` | Body and descriptive copy |
| Ink Muted | `--color-ink-muted` | `oklch(0.54 0.010 25)` | `#776B6D` | Captions, table headers, meta |
| Hairline | `--color-hairline` | `oklch(0.24 0.015 25 / 0.11)` | - | Card, row, and divider borders |
| Border Strong | `--color-border-strong` | `oklch(0.24 0.015 25 / 0.19)` | - | Inputs and secondary buttons |
| Blush | `--color-blush` | `oklch(0.955 0.028 356)` | `#FCEBF0` | Active sidebar wash, custom cakes band, hero mat |
| Blush Border | `--color-blush-border` | `oklch(0.865 0.068 356)` | `#F6C1CF` | Blush surface outline |
| Bubblegum | `--color-bubblegum` | `oklch(0.745 0.135 358)` | `#F28397` | Graphic accent, paired only with `#231A1B` |
| Rose | `--color-rose` | `oklch(0.49 0.185 356)` | `#B31B54` | High-contrast primary accent and focus ring |
| Rose Hover | `--color-rose-hover` | `oklch(0.43 0.175 356)` | `#961445` | Hover state for primary rose actions |

## Typography

- **Display Serif:** `Cormorant Garamond` (`400`, `500`, `600`). `h1` and `h2` use weight `600`, `h3` and `h4` use weight `500`, tracking `-0.02em` to `-0.025em`, `text-wrap: balance`.
- **UI and Body Sans:** `Plus Jakarta Sans` (`400`, `500`, `600`). Sentence case across buttons, nav links, form labels, and table headers. No tracked ALL-CAPS labels and no italic emphasis.
- **Numerals:** `tabular-nums` on every price, count, KPI, chart tick, and table column.

## Geometry, Controls, and Elevation

- Strict 4px spacing grid.
- Radii: controls and inputs `10px` (`rounded-[10px]`), cards and panels `16px` (`rounded-2xl`), modals and hero frames `20px` (`rounded-[20px]`). Inner radii follow outer minus padding.
- Canonical button and toolbar height scale via `app/components/ui/Button.tsx`: `sm` (`36px`), `md` (`40px` across all toolbars, search bars, filter dropdowns, and exports), `lg` (`48px` for primary storefront CTAs and submits).
- Cards lift softly off the warm linen canvas via `--shadow-card` and `--shadow-card-hover`.
- Mobile navigation uses the floating rounded dock with an elevated circular center Cart action, paired with `MobileTopBar` providing 1-tap access to the live Supabase-backed Notifications popover.

## Motion

- Single easing curve: `EASE_EDITORIAL = [0.22, 1, 0.36, 1]`.
- Durations: `160ms` for interactive feedback, `240ms-320ms` for reveals and overlays.
- Explicit transition properties only; never `transition-all` or layout property animation.
- Respect `prefers-reduced-motion: reduce` globally in CSS and via `useReducedMotion()` in Framer Motion components.

## Copy and Accessibility

- Direct, plain bakery copy in active voice. No exclamation marks, no em-dashes, no emojis, no hype words.
- Every control meets WCAG AA contrast (`>= 4.5:1` normal text, `>= 3:1` large text), visible `:focus-visible` ring, semantic HTML (`<button>` for actions, `<Link>` for navigation), and `>= 44px` tap targets on mobile.
