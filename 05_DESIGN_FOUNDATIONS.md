# 05 — Astrivo design foundations: pressed-surface communication UI

## Context and goal
Turn the supplied **Relevo & Vinco** tactile inkless/pressed-board aesthetic into an original, accessible **Astrivo** communication interface. Evoke debossed surfaces, warm material edges, restrained highlights and low-noise surfaces. Do **not** copy an e-commerce storefront, packaging product imagery, logos, headings, page density or brand copy. Brand is always **Astrivo**.

## Design direction
**Concept name:** *Pressed Signal*. Desktop-first high-density communication workspace with the warmth of crafted material, quietly layered surfaces and precise real-time utility. Use shallow inset/emboss effects for controls and cards, not gratuitous 3D textures. Contrast and readability override fidelity to the source.

## Source tokens (visual reference, not universally accessible combinations)
These were provided by the user and are preserved for traceability:

```text
font.family.primary = Instrument Sans
font.family.stack = Instrument Sans, Instrument Sans Fallback, Arial, sans-serif
font.size.base = 17px; font.weight.base = 400; font.lineHeight.base = 26.35px
font.size.xs=13px; sm=15px; md=16px; lg=17px; xl=21px;
font.size.2xl=25.5px; 3xl=27px; 4xl=34px
color.text.primary=#36261a
color.text.secondary=#d4b08f
color.text.tertiary=#6b4c34
color.surface.base=#000000
color.surface.raised=#47331f
space.1=4px; space.2=5px; space.3=8px; space.4=10px;
space.5=14px; space.6=16px; space.7=22px; space.8=26px
radius.xs=6px
motion.duration.instant=220ms; motion.duration.fast=250ms
```

Supplied shadow references:

```css
--ref-shadow-1: color(srgb 0.968627 0.909804 0.823529 / 0.8) -1px -1px 0px 0px, color(srgb 0.121569 0.0784314 0.0431373 / 0.22) 1px 1px 0px 0px, color(srgb 0.121569 0.0784314 0.0431373 / 0.2) 3px 5px 6px 0px, color(srgb 0.121569 0.0784314 0.0431373 / 0.26) 12px 18px 28px 0px;
--ref-shadow-2: color(srgb 0.121569 0.0784314 0.0431373 / 0.38) 0.2809px 6px 0.7023px 0px inset, color(srgb 0.121569 0.0784314 0.0431373 / 0.35) 0.0702px 1px 0.1405px 0px inset, color(srgb 0.968627 0.909804 0.823529 / 0.85) -0.0702px -1px 0px 0px inset;
```

**Accessibility correction:** `#36261a` on `#000000` has approximately **1.45:1** contrast and must NOT be used for normal text. `#6b4c34` on `#000000` is approximately **2.71:1** and also fails normal text contrast. `#d4b08f` on `#47331f` is approximately **5.91:1** and can be acceptable for normal text. Always test final combinations, overlays, disabled appearance and hover states with rendered backgrounds.

## Astrivo semantic color tokens (dark default)
| Token | Value | Usage |
|---|---|---|
| `--color-canvas` | `#17120F` | Main application canvas |
| `--color-rail` | `#100D0B` | Hub icon rail |
| `--color-sidebar` | `#211914` | Room navigation |
| `--color-surface` | `#2B211B` | Card/dialog/menu |
| `--color-surface-raised` | `#47331F` | Elevated pressed-surface panel |
| `--color-surface-hover` | `#523C29` | Interactive hover area |
| `--color-surface-active` | `#62472E` | Active inset surface |
| `--color-text-primary` | `#F5E9D8` | Normal primary text |
| `--color-text-secondary` | `#D4B08F` | Secondary/supporting text |
| `--color-text-muted` | `#B9A18B` | Muted but readable text |
| `--color-accent` | `#D4B08F` | Primary button backgrounds/icons |
| `--color-on-accent` | `#36261A` | Button text on accent |
| `--color-border` | `#92775E` | Boundaries, muted controls (verify on each surface) |
| `--color-focus` | `#F3CE9B` | Visible focus ring |
| `--color-success` | `#B5E2BC` | Success text/indicator |
| `--color-warning` | `#FFD09A` | Warning text/indicator |
| `--color-danger` | `#FFB4A3` | Error text/indicator |
| `--color-overlay` | `rgba(0,0,0,.72)` | Dialog backdrop; verify layered contrast |

Do not insert hex values directly into UI component styles; these are definitions for semantic CSS variables. Prefer `text-primary`, `bg-surface`, etc. via Tailwind semantic mapping. **Important state-specific contrast:** `--color-text-secondary` on `--color-surface-active` is only about 4.23:1 and `--color-text-muted` on the active surface is lower; both must be replaced by `--color-text-primary` in that state or remapped to a verified stronger contrast. Similarly, the border token against some raised surfaces is insufficient as a sole essential boundary, so focus and critical outlines must use the stronger focus token. Verify every actual foreground/background pair; role colors and mention highlights must be readable in context.

## Optional light theme (entirely separate semantic mapping)
| Token | Value |
|---|---|
| `--color-canvas` | `#F6EBDD` |
| `--color-rail` | `#E5D3BF` |
| `--color-sidebar` | `#EFE0CF` |
| `--color-surface` | `#FFF5E9` |
| `--color-surface-raised` | `#E6D0B8` |
| `--color-surface-hover` | `#EAD6BE` |
| `--color-surface-active` | `#DFC6A9` |
| `--color-text-primary` | `#36261A` |
| `--color-text-secondary` | `#624631` |
| `--color-text-muted` | `#71513D` |
| `--color-accent` | `#47331F` |
| `--color-on-accent` | `#FFF5E9` |
| `--color-border` | `#9B785C` |
| `--color-focus` | `#6A3F1D` |
| `--color-success` | `#175F37` |
| `--color-warning` | `#83500B` |
| `--color-danger` | `#992B25` |

Run contrast checks before considering either palette final. Light theme must not be implemented by simple inversion.

## Typography
- **Must** use `Instrument Sans` where licensed/available; fallback stack as specified. Prefer `next/font` when supported by package version.
- **Must** map semantic typography (`body`, `body-strong`, `meta`, `caption`, `section-heading`, `page-title`) to the supplied typographic scale. Do not sprinkle custom sizes through views.
- **Must** default body text to 17px / 26.35px and use 16px or 15px only where density permits and contrast remains legible. Captions 13px must not contain crucial controls or low-contrast content.
- **Should** use tabular numerals for counters, timestamps and participant counts.
- **Must** allow 200% text zoom without loss of core content or control.

## Spacing / density / geometry
- **Must** use provided `space.1`–`space.8` scale for ordinary component internals and rhythms; do not create a proliferation of arbitrary pixel values.
- Additional layout tokens may be defined once for desktop shell widths and device breakpoint behavior, not per component: `--hub-rail-width: 72px`; `--sidebar-width: 264px`; `--context-width: 280px`; `--header-height: 56px`; `--composer-min-height: 56px`.
- **Must** use `radius.xs=6px` for compact controls; supplementary radius tokens: `radius.sm=8px`, `radius.md=12px`, `radius.lg=16px`, `radius.pill=999px`.
- **Should** use inset/emboss shadow semantics: `--shadow-raised`, `--shadow-pressed`, `--shadow-overlay`; simplify the supplied shadows at mobile scale or high density.
- **Must** avoid a visible border/shadow for every chat row; use whitespace and typography to support scanning.

## Motion
- Instant response interaction: 220ms; fast transition: 250ms. Complex page transitions should stay subtle and must obey `prefers-reduced-motion`.
- No bounce animations on every message; no large drifting stars behind text; no motion that obscures focus, typing or moderation actions.
- Prefer opacity, small translate (where appropriate) and shallow shadow adjustments. Activity indicators should not rely on motion alone.

## Visual system
- Brand mark: original concentric signal/orbit emblem, not copied from reference.
- Iconography: one consistent icon library, labels for ambiguous icons, stroked forms, no emoji as sole controls.
- Imagery: illustrations may depict quiet raised/debossed material abstraction; never use e-commerce packaging photography as Astrivo content.
- Materiality: a pressed-card metaphor in profile cards, settings and elevated surfaces; main chat canvas remains flat and readable.

## Contrast, focus and targets — measurable rules
- **Must** meet WCAG 2.2 AA normal text contrast >= 4.5:1 and large text >= 3:1; icons and essential UI boundaries >= 3:1 against adjacent colors.
- **Must** show visible `:focus-visible` ring with at least 2px solid semantic focus color and adequate separation; do not remove outline without a stronger replacement.
- **Must** satisfy WCAG 2.2 AA target size exceptions, generally use >= 24×24 CSS px interactive targets, and **should** aim for >= 40×40 on touch-heavy controls.
- **Must** test keyboard navigation at 320px reflow and 200% zoom, with no horizontal scrolling for ordinary content.
- **Must** provide text/pattern status labels in addition to color.

## Known reference density
Reference site observes links (29), lists (9), navigation (4), buttons (3), inputs (3). **Do not reproduce these counts.** Astrivo has a fundamentally different density profile: heavy navigation, live message lists, participant controls, multiple permissioned toolbars, and real-time presence; prioritize navigational clarity over aesthetic literalism.

## QA checklist
- [ ] Astrivo name and custom visuals, not third-party storefront branding.
- [ ] All colors used via semantic tokens; no invalid text pairings.
- [ ] Light and dark themes pass contrast checks.
- [ ] Body scale, spacing scale, radii and motion tokens respected.
- [ ] Focus visible and logical keyboard order in every layout.
- [ ] No blurred/dimmed low-contrast body text from decorative material effects.
- [ ] Chat and voice surfaces remain readable and responsive under heavy use.
