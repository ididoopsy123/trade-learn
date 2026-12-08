# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three groups, in this order of priority for the core flow (confirmed by the owner, Dec 8, 2026):

1. **Total beginners** who have never placed a trade. Their job: learn one concept, try it right away with simulated money, and find out how they did. They hit jargon before it's explained, and they leave when an interaction feels janky.
2. **Newer traders** who have traded a little. Their job: realistic practice before using real money. That means spreads, fees, slippage and fills that aren't too perfect, plus risk rules (consistent risk per trade, loss limits) and an honest review of each decision.
3. **Active traders** who want a sharper simulator: the Day and Swing simulators, scenarios, and journal (Pro).

Most visitors arrive on a phone from a social or Reddit link, open lesson 1 without an account, and decide in that first session whether to continue.

## Product Purpose

Trade Mastery is a trading academy with a market simulator attached. Each concept is taught, practised immediately with virtual money, and then reviewed: what happened, what it cost, and whether the learner followed their plan. Success is a learner who can explain and apply a concept (size a position, set a stop, follow a plan). Lesson completion alone doesn't count, and neither does profit.

## Positioning

The loop is **learn → try it now → get feedback on the decision**. Neighbouring simulators either only teach (courses, videos) or only simulate (paper-trading accounts, chart replay). Trade Mastery:

- connects each lesson to a practice step;
- models what paper trading usually hides (bid/ask fills, slippage on stops, fees, funding on leveraged crypto);
- grades the decision (A–F) separately from P&L, so a planned loss can outscore a lucky win that broke the plan.

## Operating Context

- Static vanilla-JS single-page app served by Cloudflare Workers static assets at trademastery.ca: homepage `index.html`, app `app.html`, plus guides, the trade-cost calculator and legal pages.
- Supabase handles accounts and cloud saves. Sign-up emails go out through Resend from hello@trademastery.ca with a tap-to-confirm link.
- Stripe payment link for Pro.
- First-party funnel analytics go to the Supabase `events` table. Collection is ON and described in privacy.html. Sales are counted from Stripe.
- Guests open lesson 1 without an account. Sign-up comes after lesson 1, and lesson 1 progress carries into the account, which then continues at lesson 2.

## Capabilities and Constraints

- Lessons (Level 0 basics through Level 7, plus Crypto) with steps: explain, do (numeric, chart choice, click candle), quiz, scenario.
- Simulators: Terminal (guided first trade), Day, Swing, Crypto, plus scenarios, journal, portfolio, tests and challenges.
- Every closed trade gets a fills and costs review and a decision grade. Risk tools: stop, 1% sizing, 2R target, coach.
- Stock prices in the simulator are simulated, not live market data. Optional real crypto data comes from CoinGecko/Binance.
- Free tier: 14 lessons plus the practice simulator. Pro: one-time $20 CAD plus applicable tax (not a subscription) for Day and Swing, Levels 3–7 plus Crypto (25 lessons), and all 9 scenarios. Price and checkout must not change without owner approval.
- No build framework. `node tools/build.js` produces dist/ single-file builds. Bump the service worker VERSION on each release.
- Language: English is the default and primary language. Arabic is the second language and is not prioritised ahead of the redesign. It starts with the core beginner journey on a structure that later lessons can extend.
- Follow-up ideas, not built: custom starting balances, and loss-limit lockouts that resist a balance reset.

## Brand Commitments

- Name: Trade Mastery. Domain trademastery.ca. Canadian, sole operator.
- Voice: plain, honest and beginner-first. Introduce a term in context before using it. Make no income or results promises, and always say the money is simulated and it's education, not financial advice.

## Evidence on Hand

- Real product screens and lessons in the repo. Two promo videos plus a fills-and-costs short and a lesson 1 short (in the Drive folder).
- No testimonials, ratings, user counts or sales to cite. Stripe shows 0 sales. Never fabricate any of these.
- Reddit feedback (paraphrased, not quotable as endorsements): the site looked "vibe coded"; some lesson interactions felt janky; the hero over-focused on the simulator; terms appear before they're explained; paper trading misses real costs and emotional pressure.

## Product Principles

1. One concept, then use it straight away. Never stack terms ahead of practice.
2. The decision is graded, not the outcome. The plan and the process are what we score.
3. Show the real costs. If the simulator models it, the review shows it; if it doesn't, we don't claim it.
4. The next action is always obvious, and progress is never lost.
5. Be honest about limits: practice builds skills, but it isn't proof of real-money results.

## Accessibility & Inclusion

Mobile-first. Keyboard navigable. Respect reduced motion. Right-to-left layout for Arabic, with numbers and chart axes kept left-to-right and readable.
