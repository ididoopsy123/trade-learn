# Funnel analytics: how it works and how to turn it on

Status: **built, deployed, switched OFF** (`analytics.enabled: false` in `js/config.js`).
It stays off until you approve the Privacy Policy change below, because the current policy says
"We do not use analytics, tracking or advertising cookies."

## What it records

First-party only: no Google Analytics, no cookies, no third-party scripts. Each step is a row in the
Supabase table `public.events`. Browsers can insert rows but cannot read them; only you can read them,
through the SQL editor.

| Event | Fired when | Counted |
|---|---|---|
| `landing_view` | homepage opens | once per browser session |
| `start_click` | "Try lesson 1 free" clicked (`props.cta` = hero / pricing / …) | every click |
| `pricing_pro_click` | Pro button on the homepage pricing card | every click |
| `lesson1_start` | lesson 1 opened (guest or signed in) | once per visitor |
| `lesson1_complete` | lesson 1 finished | once per visitor / account |
| `signup_view` | sign-up screen shown | once per session |
| `signup_start` | sign-up form first submitted | once per visitor |
| `signup_complete` | account created (`props.confirm` = email confirmation needed) | once per account |
| `account_active` | first time an account is signed in (i.e. email confirmed) | once per account |
| `app_open` | app opened | once per session |
| `lesson2_complete` | lesson 2 finished | once per account |
| `first_trade_closed` | first simulator trade closed (`props.grade`, `props.guided`, `props.exit`) | once per account |
| `pro_offer_view` / `_pro` / `_free` | Pro offer after the first trade review, and which button was picked | once per session |
| `pro_view` | Pro upgrade panel opened | once per session |
| `checkout_click` | "Buy Pro" clicked (opens Stripe) | once per session |

**Purchases are never counted in the browser.** Paid orders come only from Stripe, through the webhook
that writes `profiles.order_id`. Each order id is unique, so a purchase is counted once even if
someone refreshes the thank-you page.

Each row carries a random visitor id, a random session id and, after sign-in, the account's uuid.
It also records:

- first-touch source: `utm_source`/`ref` or the referring domain, kept for 30 days;
- device: phone, tablet or desktop;
- the page path;
- an `is_test` flag.

It never records emails, names, passwords, tokens, IP addresses or full URLs.

## Marking your own visits as tests

Open `https://trademastery.ca/?tm_test=1` once in each browser you use. That browser's rows get
`is_test = true` and the metrics queries leave them out (localhost is always treated as a test).
To undo it, open `?tm_test=0`.

For Reddit and other posts, add a source to the link, for example
`https://trademastery.ca/?utm_source=reddit&utm_campaign=r_daytrading`. Cloudflare's free plan
can't show referrers, so this tag is the only way to tell which post sent someone.

## Turning it on (needs your approval)

1. Replace the "Analytics and cookies" section of `privacy.html` with:

   > **Analytics and cookies**
   > We don't use cookies, advertising trackers or third-party analytics. To learn where people get
   > stuck, the App records anonymous usage steps, for example "opened lesson 1" or "finished the
   > first practice trade". Each step is stored with a random ID kept in your browser, your device
   > type (phone, tablet or desktop) and the website or campaign that referred you. If you're signed
   > in, the step is linked to your account so we can count it once. We don't record your email,
   > name, IP address or what you type. This data is stored with Supabase and is used only to improve
   > the App. To delete it, email support@trademastery.ca.

   Then update "Last updated".
2. In `js/config.js`, set `analytics: { enabled: true, table: 'events' }`.
3. Bump `VERSION` in `sw.js`, run `node tools/build.js`, then commit and deploy.
4. Open `/?tm_test=1`, click through lesson 1, and check that rows appear:
   `select name, is_test, at from events order by at desc limit 20;`

The table, its row-level security and its grants are already live in Supabase (`supabase/schema.sql`,
section 5), so nothing else needs setting up.

## Reading the numbers

Paste the queries in `tools/metrics.sql` into the Supabase SQL editor:

- query 4: step counts by source and device over the last 7 days, excluding tests;
- query 5: paid orders by source;
- note 6: checkout starts and abandonment, which are only visible in Stripe → Payments → Checkout sessions.

### The three numbers to watch each week

1. **Lesson 1 completed → account created** (`lesson1_complete` → `signup_complete`). Is the free
   lesson persuading people to sign up?
2. **Account created → email confirmed** (`signup_complete` → `account_active`). If this is low,
   confirmation emails aren't arriving. The default Supabase mailer sends only about 2 emails an hour.
3. **First practice trade → checkout click** (`first_trade_closed` → `checkout_click`), alongside
   paid orders in Stripe.
