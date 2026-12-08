---
name: Trade Mastery
description: A marked practice workbook for learning to trade with simulated money.
colors:
  ballpoint-blue: "#1f3fbf"
  ballpoint-blue-wash: "rgba(31, 63, 191, 0.08)"
  gain-green: "#0f7b4f"
  gain-green-wash: "rgba(15, 123, 79, 0.1)"
  marking-red: "#c2362f"
  marking-red-wash: "rgba(194, 54, 47, 0.09)"
  partial-gold: "#8a5a00"
  partial-gold-wash: "rgba(245, 197, 24, 0.22)"
  highlighter: "#ffec8a"
  desk: "#f4f6fa"
  desk-shade: "#eef1f6"
  sheet: "#ffffff"
  sheet-tint: "#f7f9fc"
  hairline: "#dde2ea"
  hairline-strong: "#c8cfda"
  graphite: "#18202b"
  pencil: "#4f5a69"
  pencil-faint: "#667080"
  grid-rule: "rgba(31, 63, 191, 0.07)"
typography:
  display:
    fontFamily: "'Source Serif 4', Georgia, serif"
    fontSize: "clamp(2.15rem, 4.6vw, 3.6rem)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "'Source Serif 4', Georgia, serif"
    fontSize: "1.55rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title:
    fontFamily: "'Public Sans', system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "'Public Sans', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "'Public Sans', system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 500
  numeric:
    fontFamily: "'IBM Plex Mono', ui-monospace, Menlo, Consolas, monospace"
    fontWeight: 600
  grade:
    fontFamily: "'Source Serif 4', Georgia, serif"
    fontSize: "1.35rem"
    fontWeight: 700
rounded:
  sm: "6px"
  md: "8px"
  option: "9px"
  panel: "12px"
  pill: "20px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
components:
  button:
    backgroundColor: "{colors.desk-shade}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary:
    backgroundColor: "{colors.ballpoint-blue}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "#2a4fd6"
  button-buy:
    backgroundColor: "{colors.gain-green}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
  button-sell:
    backgroundColor: "{colors.marking-red}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.md}"
  option:
    backgroundColor: "{colors.sheet-tint}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.option}"
    padding: "10px 12px"
  option-selected:
    backgroundColor: "{colors.ballpoint-blue-wash}"
  option-right:
    backgroundColor: "{colors.gain-green-wash}"
  option-wrong:
    backgroundColor: "{colors.marking-red-wash}"
  input:
    backgroundColor: "{colors.desk-shade}"
    textColor: "{colors.graphite}"
    rounded: "7px"
    padding: "8px 10px"
  grade-ring:
    textColor: "{colors.marking-red}"
    rounded: "50%"
    size: "46px"
  toast:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.md}"
    padding: "9px 12px"
  lesson-nav:
    backgroundColor: "rgba(244, 246, 250, 0.92)"
    rounded: "{rounded.panel}"
    padding: "10px"
---

# Design System: Trade Mastery

## Overview

**Creative North Star: "The Workbook"**

Every screen is a worksheet. You read one idea, write an answer or a trade plan, and it comes back marked: a pen circle and tick when it is right, a circle and × when it is not, and a tilted grade ring for the coach's execution grade. The ground is light, cool paper with a faint blue grid behind charts and checklists. Headings are set in a book serif, the working text in a plain sans, and every price, size and amount in a monospace that reads like handwritten figures in a ledger column.

Restraint carries the system. There is one ink-blue accent for the next action and links, red and green for marking and for P&L, and a yellow highlighter for the single word a reader must not miss. The system rejects the dark neon trading-terminal default: no black canvas, no glow, no gradient fills.

Structure and restraint took cues from Linear's and Stripe's public DESIGN.md files (voltagent/awesome-design-md). The system itself is original to this product.

**Key Characteristics:**
- Light graph-paper ground, white sheets with a hairline border and a soft two-layer shadow.
- Pen marks (circle + tick, circle + ×, grade ring) are the feedback vocabulary.
- The process grade always sits apart from the P&L figure.
- Mono for every number; serif for headings; sans for everything else.
- Short ink-in motion for marks, none under reduced motion.

## Colors

A cool paper-and-ink palette: graphite text, one ballpoint blue, and marking-pen red and green.

### Primary
- **Ballpoint Blue** (ballpoint-blue): the primary button, links, focus rings, the selected option, the active guide step. Its wash tints selected options, info notes and input focus halos.

### Secondary
- **Gain Green** (gain-green): gains, correct answers, ticks on the plan checklist, A and B grades, the Buy button.
- **Marking Red** (marking-red): losses, wrong answers, the × mark, C-and-below grade rings, the Sell button.

### Tertiary
- **Partial Gold** (partial-gold): partly right answers (`okish`), option scores, the C grade on reviews. Its wash is a warm yellow tint.
- **Highlighter** (highlighter): the `.mark` underlay on one key word, and text selection.

### Neutral
- **Desk** (desk): page background. **Desk Shade** (desk-shade): default buttons, inputs, segmented controls.
- **Sheet** (sheet) and **Sheet Tint** (sheet-tint): cards and worksheets; tint for options, givens and info blocks.
- **Hairline** (hairline) and **Hairline Strong** (hairline-strong): borders on sheets, and on buttons, inputs and options.
- **Graphite** (graphite): body text. **Pencil** (pencil): secondary text. **Pencil Faint** (pencil-faint): disabled and tertiary labels.
- **Grid Rule** (grid-rule): the 16px graph-paper lines in `--paper-grid`, used behind charts, the example figure and the plan checklist only.

### Named Rules
**The One Pen Rule.** Blue is the only action color. A screen has one blue primary button; everything else is a neutral button or a link.

**The Marking Rule.** Red and green mean right/wrong or loss/gain, nothing else. Never use them for decoration or brand emphasis.

**The One Highlight Rule.** The highlighter marks one word or phrase per block. Two highlights means neither is key.

## Typography

**Display Font:** Source Serif 4 (Georgia fallback), weights 500–700, optical sizing on.
**Body Font:** Public Sans (system-ui fallback), 400–700.
**Label/Mono Font:** IBM Plex Mono (ui-monospace fallback), 400–600.
**Arabic:** IBM Plex Sans Arabic replaces both body and display under `lang="ar"`, loaded on demand by i18n.

**Character:** A textbook serif for the ideas, a civic sans for the instructions, and a ledger mono for the money.

### Hierarchy
- **Display** (600, clamp 2.15–3.6rem, 1.05): homepage hero headline only.
- **Headline** (700, 1.55rem, 1.2): h1/h2 section and view titles; balanced wrap, slight negative tracking. Section h2 on the homepage scales to clamp(1.6rem, 3vw, 2.2rem).
- **Title** (600, 1.05rem): h3/h4 in Public Sans, card and panel titles. Guide headings and lesson-complete titles switch back to the serif.
- **Body** (400, 15px, 1.55): all running text; lead paragraphs to 1.12rem and about 34em measure.
- **Label** (500, 0.8rem, pencil): field labels and captions.
- **Numeric** (mono, 600): prices, sizes, P&L, amounts, number inputs, option keys.
- **Grade** (serif 700): the letter inside a grade ring (1.35rem small, 1.9rem on the trade review).

### Named Rules
**The Ledger Rule.** Every price, quantity and money amount is set in IBM Plex Mono. A number in the body face is a bug.

## Layout

Mobile-first. The app is a fixed left rail (236px) plus a scrolling workspace under a 58px top bar; the rail becomes an off-canvas drawer at 900px and below. The homepage is a centred 1180px column with 20px minimum side gutters that respect safe areas; hero is copy left, example sheet right on desktop, stacked on phones. Spacing steps by 4px: 8px between buttons, 12px between grid cells, 16px card padding (13px on phones), 22px on the example sheet. Sections on the homepage are separated by 64px and a hairline. On phones, the guided first trade reorders the terminal so the plan ticket follows the quote, before the chart.

## Elevation & Depth

Mostly flat paper. Sheets sit on the desk with one soft, two-layer shadow; everything else separates by hairline border and tonal tint.

### Shadow Vocabulary
- **Sheet** (`box-shadow: 0 1px 2px rgba(20,30,50,.06), 0 6px 20px rgba(20,30,50,.06)`): worksheets, the lesson body, toasts, the Pro pricing card.
- **Action lift** (`0 6px 20px` in the button's own color at about 0.23 alpha): hover on primary, Buy and Sell buttons only.
- **Bottom sheet** (`0 -4px 24px rgba(20,30,50,.14)`): the guided-trade sheet on phones.

### Named Rules
**The Paper Rule.** One shadow for sheets. No glows, no hard offset shadows, no stacked elevations.

## Shapes

Gently rounded rectangles: 8px for sheets, buttons and toasts; 6–7px for inputs and small controls; 9px for options and answer rows; 12px for the lesson nav and homepage panels; 20px pills. Pen marks are the one circular form: 28px circles for answer marks, 46px and 68px rings for grades, rotated −8° and −6° so they read as hand-drawn. Borders are 1px hairlines; pen strokes are 2–2.5px.

## Components

### Buttons
- **Shape:** gently rounded (8px), 600 weight 0.88rem Public Sans, no wrap.
- **Default:** desk-shade fill, strong hairline border, graphite text.
- **Primary:** ballpoint blue, white text; hover deepens to #2a4fd6 with an action lift.
- **Buy / Sell:** solid green / red, used only on trade tickets.
- **Ghost:** transparent, for back links and tertiary actions.
- **States:** 1px press-down on active; 0.45 opacity when disabled; 2px blue focus outline offset 2px.
- **Sizes:** sm (5px 10px, 0.8rem), lg (11px 20px, 0.98rem), block.

### Sheet
The signature container: white, hairline border, 8px radius, sheet shadow. The homepage example figure is a sheet with a caption ruled off by a hairline, numbered steps in mono 30px outline circles, a chart on graph paper, a ticked marks list, and a grade ring beside the P&L.

### Options and feedback marks
- **Option:** sheet-tint row, strong hairline, 9px radius, mono key chip (22px). Hover nudges 3px and turns the border blue; selected gets the blue wash.
- **Right / wrong:** green or red border, wash and a 1.5px ring.
- **Partial:** gold border and wash, mono score in gold.
- **Feedback line:** no box. A 28px pen circle inks in at the start edge with a tick (green) or × (red); the message stays graphite.

### Grade ring
A tilted circle in serif bold: red by default, green for A and B, gold for C on reviews. It inks in once. It is always placed beside the P&L, never merged with it.

### Review plan checklist
Rule-by-rule plan adherence on a graph-paper panel: 18px boxes with a green tick (followed), a red × and red text (broken), or pencil text (not applicable).

### Toast
Sheet surface, strong hairline, a small dot at the start: blue (info), green (good), red (bad), highlighter (XP), purple (achievement). Slides 8px and fades in; on phones it spans the top with 12px gutters.

### Lesson nav
Sticky at the bottom of a lesson, desk color at 92% with an 8px backdrop blur, 12px radius. Holds Back and Next; the floating coach button hides while it is visible.

### Guided sheet
The guided first trade: on desktop, a blue-bordered guide card with a serif heading and step dots (blue current, green done); the target control gets a blue outline and a slow pulse. On phones it becomes a fixed bottom sheet capped at 40vh, the dots hidden and the view padded so nothing sits underneath it.

### Inputs and language picker
Inputs are desk-shade with a strong hairline and 7px radius; focus turns the border blue with a 3px blue-wash halo; number inputs use mono. The language picker is a globe icon plus a native select (36px min height), with a visually hidden label.

### Icons
Line icons from the `TM.ICON` map: 24px viewBox, 1.6 stroke, round caps, `currentColor`.

## Motion

- **Ink-in** (0.45s, `cubic-bezier(0.16, 1, 0.3, 1)`): opacity, slight scale-down and blur clearing on grade rings and answer marks. This is the signature motion.
- **Fade/rise** (0.25–0.3s): feedback lines, views and toasts, 6–8px travel.
- **Price ticks** (0.7s): a brief green or red wash behind a changed price.
- **Reduced motion:** all animation and transition durations collapse to 0.01ms; marks appear already drawn.

## Language and Right-to-Left

- Copy goes through `TM.t`, keyed by the English string; a missing translation falls back to English, so layouts must survive either language.
- `html[lang][dir]` is set from the chosen language; Arabic sets `dir="rtl"` and swaps fonts.
- Numbers, prices, answers and money stay left-to-right: `.mono`, number inputs, `.amt`, `.rv-out` and bold figures are isolated with `direction: ltr; unicode-bidi: isolate`, and `.mono` does not wrap in RTL. "$10" stays "$10" after an Arabic word.
- Use logical properties (`margin-inline-start`) for new layout; pen marks, lists and the drawer mirror to the right edge in RTL. Chart axes stay LTR.
- Arabic headings drop negative letter-spacing.

## Do's and Don'ts

### Do:
- **Do** put every new view on sheets over the desk, using the existing tokens, not new hex values.
- **Do** give feedback as pen marks: circle + tick for right, circle + × for wrong, a tilted ring for grades.
- **Do** show the decision grade and the P&L side by side, as two separate things.
- **Do** set every number in IBM Plex Mono and isolate it LTR inside RTL text.
- **Do** use the paper grid only behind charts, worked examples and checklists.
- **Do** use `TM.ICON` line icons for UI.
- **Do** keep one blue primary action per screen.

### Don't:
- **Don't** use gradient fills or glows. The only gradients are functional: the grid ruling, the highlighter underlay, depth bars and progress rings.
- **Don't** use emoji as UI icons.
- **Don't** add colored side-stripe borders to cards, callouts or alerts.
- **Don't** add eyebrows or kickers (small uppercase labels above a heading).
- **Don't** use red or green for anything except marking and P&L.
- **Don't** highlight more than one word per block.
- **Don't** animate marks under reduced motion.
