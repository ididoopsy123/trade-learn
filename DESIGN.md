---
name: Trade Mastery
description: A chart-led practice desk for learning to trade with simulated money.
colors:
  ground: "#07090c"
  ground-raised: "#0a0d11"
  panel: "#0e1217"
  panel-tint: "#12171d"
  raise: "#181e26"
  hairline: "#20262e"
  hairline-strong: "#2e3640"
  ink: "#eef1f4"
  ink-muted: "#9aa4b1"
  ink-dim: "#7b8592"
  signal-lime: "#c6f432"
  signal-lime-wash: "rgba(198, 244, 50, 0.1)"
  on-fill: "#07090c"
  gain: "#3ddc97"
  gain-wash: "rgba(61, 220, 151, 0.12)"
  loss: "#ff5d6c"
  loss-wash: "rgba(255, 93, 108, 0.12)"
  caution: "#f2b84b"
  chart-grid: "#161b22"
typography:
  display:
    fontFamily: "'Instrument Sans', system-ui, sans-serif"
    fontSize: "clamp(2.4rem, 6vw, 4.6rem)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.04em"
  heading:
    fontFamily: "'Instrument Sans', system-ui, sans-serif"
    fontSize: "1.55rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  body:
    fontFamily: "'Instrument Sans', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  numbers:
    fontFamily: "'JetBrains Mono', ui-monospace, monospace"
    fontWeight: 500
  arabic:
    fontFamily: "'IBM Plex Sans Arabic', 'Instrument Sans', sans-serif"
rounded:
  sm: "8px"
  md: "10px"
  panel: "14px"
  plan: "16px"
---

# Design System: Trade Mastery

## Overview

Trade Mastery is a practice desk. The chart is the picture on every surface: the homepage opens on a market, lessons draw their examples on the same candles, and the simulator is a chart with a ticket beside it. The ground is near-black, text is off-white, and one lime colour marks the single action on a screen. Green and red mean gain and loss only.

The homepage tells the product in one scroll: a pinned chart moves through three states (learn, try, get marked) as the reader scrolls, so the loop is shown, not described.

References: the public Linear and Stripe DESIGN.md files (voltagent/awesome-design-md) for structure and restraint. The system itself is original.

## Colors

- **Ground `#07090c`, panels `#0e1217`, raised `#181e26`.** Depth comes from these three steps plus hairlines (`#20262e`, `#2e3640`), not shadows.
- **Ink `#eef1f4`, muted `#9aa4b1`, dim `#7b8592`.** Dim is for axis labels and footnotes only.
- **Signal lime `#c6f432`** is the action colour: primary buttons, the current step, the buy line, focus rings, links. Text on lime is `#07090c` (`--on-fill`).
- **Gain `#3ddc97` / loss `#ff5d6c`** for prices, P&L, right/wrong marks and stop/target lines. Never decoration.
- **Caution `#f2b84b`** for partly right answers, warnings and the "most important" tag.

### Named rules

- **One Signal.** One lime element leads each screen. Secondary actions are ghost buttons.
- **Market Colours.** Green and red only ever mean up/down, gain/loss, right/wrong.
- **Ledger.** Every price, amount, count and axis label is in JetBrains Mono.

## Typography

Instrument Sans for everything that is read, JetBrains Mono for everything that is counted. Headlines are tight (letter-spacing −0.04em at display size, −0.025em for headings) and short. Body 15px/1.55; nothing below 12px. Labels are sentence case; no uppercase eyebrows. Under `lang="ar"`, IBM Plex Sans Arabic replaces Instrument Sans.

## Layout

App: fixed left rail (236px) and a scrolling workspace; terminal pages use chart + ticket columns that stack on phones (watchlist → header → ticket → chart in the guided trade). Homepage: max 1180px, 20px side gutter, sections separated by hairlines and generous padding (88px, 64px on phones). Breakpoints 560 / 760 / 900px.

## Elevation

Flat. Panels are separated by tone and a 1px hairline. The only shadows: the pinned story chart on phones (so it reads above scrolling text) and modals. No glows.

## Components

- **Buttons.** 10px radius. Primary: lime fill, dark text. Ghost: transparent with hairline. Buy: gain fill; Sell: loss fill, both with dark text.
- **Panels / sheet.** `--panel` with hairline border, 10–14px radius.
- **Options and feedback marks.** Selected answers get a green tick or red cross drawn in a ring, with a short ink-in.
- **Grade ring.** 46px circle, letter grade in the display face. A/B in gain, lower grades in loss, lime on the homepage example. Always shown beside P&L, never merged with it.
- **Plan checklist.** Under each trade review: stop set before buying, sized to 2% risk or less, target set, stop kept, exit per plan.
- **Toast.** One at a time, top of the screen, hairline border with a coloured dot.
- **Lesson nav.** Sticky bottom bar with Back / Next; Next is never hidden and ignores double taps.
- **Language picker.** Compact select with a globe icon; languages in their own scripts.
- **Icons.** `TM.ICON` line icons (1.6px stroke). Level and rank badges may use emoji as game art.
- **Story chart (homepage).** SVG candles, step tabs (1 Learn, 2 Try, 3 Get marked) that also act as buttons, and a readout strip that swaps per step.

## Motion

Short and tied to something happening: candles draw in, the story chart advances with scroll, sections rise 18px and fade in once, the grade ring inks in (0.45s), the nav turns solid after scrolling, the hero chart drifts at a quarter of scroll speed. Easing `cubic-bezier(0.16, 1, 0.3, 1)`. Under `prefers-reduced-motion` everything shows its end state immediately.

## Language and right-to-left

Copy goes through `TM.t(english)` with English as the key and fallback. In RTL, numbers, money, mono text and the logo are isolated left-to-right and mono does not wrap, so prices and axes stay readable.

## Do's and Don'ts

Do:
- Let a chart carry the explanation wherever one fits.
- Keep the grade and the P&L side by side and separate.
- Put the next action in lime and make it the only lime thing.

Don't:
- Use gradients as decoration (only functional fades, e.g. the hero chart into the page).
- Use emoji as UI icons, side-stripe accents, uppercase eyebrows or dot-separated meta lines.
- Add glows, neon shadows or more than one accent colour.
- Use green or red for anything other than market direction and right/wrong.
