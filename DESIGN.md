---
version: 1
name: Flag Skool — Calm Studio, Warm Ledger
description: A learning-community app that reads like a calm studio. Warm paper neutrals, one brand red reserved for the next action, ink for selection, a characterful display face for titles and numbers, and rows instead of card walls. Chrome recedes; the member's progress and money are set as real typography.

colors:
  # Semantic tokens (src/app/globals.css). Light / dark.
  bg: "n-50 / n-950"
  surface: "n-0 / oklch(0.195 0.008 60)"
  surface-2: "n-100 / oklch(0.25 0.008 60)"
  surface-3: "n-200 / oklch(0.30 0.008 60)"
  sidebar: "n-100 / oklch(0.175 0.007 60)"
  border: "n-200 / oklch(0.285 0.008 60)"
  border-strong: "n-300 / oklch(0.36 0.008 60)"
  input: "oklch(0.66 0.01 75) / oklch(0.5 0.008 60)"   # 3:1 control boundary
  fg: "n-900 / n-100"
  fg-muted: "n-600 / n-400"
  fg-subtle: "oklch(0.53 0.01 70) / oklch(0.63 0.01 70)"
  accent: "brand-600 = oklch(0.577 0.215 27) ≈ #dc2626 (FlagIQ red)"
  accent-soft: "brand-50 / oklch(0.28 0.06 27)"
  link: "brand-700 / brand-400"
  success: "green-600 / green-400"
  danger: "rose-600 / rose-400"
  streak: "ember-500 (stats only)"

typography:
  display: "Bricolage Grotesque 600 — display-xl, display-lg, title-lg, title-md, stat"
  ui: "Instrument Sans 400/600 — everything else"
  code: "JetBrains Mono"
  scale:
    display-xl: "clamp(36→56px) / 1.05 / -0.03em"
    display-lg: "clamp(30→44px) / 1.1 / -0.025em"
    title-lg: "clamp(24→30px) / 1.2 / -0.02em"   # every page h1 (PageHeader)
    title-md: "clamp(20→22px) / 1.3"
    title-sm: "17px / 1.35, weight 600"
    body: "16px (inputs always 16px on mobile), 14px dense UI"
    caption: "12.5px / 1.4"

radius: { xs: 4px, md: 6px, lg: 8px, card: 10px, 2xl: 16px (sheets, modals, video), pill: 999px }
elevation: { 0: "border only (cards)", 1: "shadow-pop (menus, popovers)", 2: "shadow-modal (dialogs, sheets)" }
motion: { ease-out: "cubic-bezier(0.2,0,0,1)", durations: "120 / 180 / 240ms", reduced-motion: "respected globally" }
icons: "lucide-react via LucideProvider: stroke 1.5, 20px default (16 in dense rows)"
---

# Flag Skool design system

Live reference: run `npm run dev` and open **/dashboard/design** (dev only) to see every token and primitive in light and dark side by side.

## Principles

1. **Chrome recedes.** Headers, rails and tabs sit on `bg` / `sidebar` with hairline borders and no shadows. Content carries the colour.
2. **One red, for the next action.** `bg-accent` goes on primary buttons, the progress fill, today's date, unread counts. Keep it under ~10% of any screen. **Selection is ink**, not red: active pills, the selected choice card, the active nav item and sent chat bubbles use `bg-fg text-bg` or `bg-surface-2 font-semibold`.
3. **Rows, not card walls.** Lessons, members, events, settings, leaderboards and feed posts are rows in one bordered `divide-y` surface. Cards are for things you pick between (courses, communities, plans). A card never sits inside a card.
4. **Numbers are typography.** Counts, points, prices and progress use `stat` (display face) plus `tabular-nums`. Stat groups are a hairline grid (`gap-px bg-border`), not KPI tiles.
5. **Sentence case.** No uppercase or tracked labels. The one small-label style is the `eyebrow` utility.
6. **Warm, not grey.** Neutrals carry hue 60–75. There are no raw Tailwind palette colours and no indigo, violet or purple.

## Tokens → utilities

Components use only the semantic utilities: `bg-bg`, `bg-surface(-2|-3)`, `bg-sidebar`, `text-fg(-muted|-subtle)`, `border-border(-strong)`, `border-input`, `bg-accent`, `bg-accent-soft`, `text-link`, `text-success`, `text-danger`, `text-streak`, `shadow-pop`, `shadow-modal`, `rounded-card`, `font-display`, `text-display-*`, `text-title-*`, `text-caption`.

- `@theme inline` maps them to `--app-*` variables, so `data-theme="dark"` on any element re-themes its subtree.
- `<html data-theme>` is always set before paint by `themeInitScript` in `src/lib/theme.ts`.
- `font-bold`, `font-extrabold` and `font-black` all resolve to 600. There are two UI weights: 400 and 600.

## Primitives (`src/components/ui`)

| Need | Use |
|---|---|
| Page title + actions | `PageHeader`: exactly one per screen, h1 in `title-lg` |
| Buttons, or links styled as buttons | `Button` / `buttonClasses({ variant, size })`: primary · secondary · ghost · danger; sm 36 · md 44 (40 desktop) · lg 52 |
| Inputs | `fieldControlClasses`, `fieldLabelClasses`, `FieldMessage`; prefix/suffix (₦, days) via `fieldAffixClasses` + `fieldAffixInputClasses` |
| Pick one of N | `ChoiceCard` inside `role="radiogroup"` |
| Filters | `Pill` (active = ink) |
| Status | `Badge` (neutral; semantic colour always with its word); settings use `Tag` |
| Settings row | `SettingRow` / `SettingGroup` / `LockedRow` (`admin/settings/settings-ui.tsx`) |
| List item | `ListRow`, min 56px, whole row is the tap target |
| Numbers | `Stat` |
| Empty | `EmptyState`: icon, what goes here, one action |
| Loading | `Skeleton`; route-level `PageSkeleton` (feed · grid · list · player) in `loading.tsx` |
| No image | `PlaceholderCover` (monogram tile) or `CommunityIcon`; never a gradient or emoji |
| Overlays | `Modal`: bottom sheet under `sm`, `rounded-2xl shadow-modal` above |

## Icons

- lucide only: no hand-drawn SVGs and no emoji as UI icons.
- Brand marks are the exceptions: the Flag Skool crest (`BrandGlyph` = shield only, for small sizes; `BrandCrest` = full crest, where it has room, assets in `public/brand/`), Zoom/Meet/YouTube glyphs, and the upload progress ring.
- Emoji are fine when they are **user data**, such as post-category emoji and post bodies.
- Icon-only buttons need `aria-label`, and decorative icons get `aria-hidden`.

## Layout

- Member pages: content first, then a 300px rail from `lg` up.
  - Feed and lesson content is max 720px.
  - Classroom and calendar run to 1120px.
- Mobile (<768):
  - Bottom `MobileTabBar` (4 tabs + More), hidden inside the lesson player.
  - Search opens as a sheet.
  - Settings navigation becomes a horizontal strip.
  - Chat shows one pane at a time.
- Side gutter is 16px. Tap targets are ≥ 44px, and there is never horizontal page scroll.

## Checklist before shipping a screen

- [ ] One `PageHeader`; the h1 is the page's name.
- [ ] Red only on the primary action / progress. Selection is ink.
- [ ] No card inside a card. Lists are `divide-y` rows.
- [ ] Every number uses `tabular-nums` (and `stat` if it's a headline figure).
- [ ] No uppercase, no gradients, no emoji icons, no raw palette classes.
- [ ] Designed empty state and a `loading.tsx` skeleton.
- [ ] Works at 360px and in dark mode. Text ≥ 4.5:1 and control borders ≥ 3:1.
- [ ] Motion only on `transform`/`opacity`, 120–240ms, honours reduced motion.

## Enforcement

`src/lib/__tests__/design-guard.test.ts` scans all of `src/` on every `npm test`. It fails on:

- raw palette classes
- indigo, violet or purple
- gradients outside the OG image routes
- `animate-bounce`
- `uppercase` in class lists

If you need an exception, extend the allowlist in `src/lib/design-guard.ts` with a comment saying why.
