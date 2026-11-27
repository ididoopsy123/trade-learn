# Selling Trade Mastery: setup guide

The code is ready to sell. What's left is creating your accounts and filling in one config file. Plan on an afternoon.

## How it works

| Page | What it is |
|---|---|
| `index.html` | Sales landing page with pricing, FAQ and a "Start free" button |
| `app.html` | The app. The free tier works straight away; Pro unlocks with a license key |
| `terms.html`, `privacy.html` | **Draft** legal pages. Fill in the [BRACKETS] and get them reviewed |
| `manifest.webmanifest`, `sw.js` | Make it installable as an app on phones and desktops, and let it run offline |
| `js/config.js` | **The one file you edit**: price, checkout link, product ID, support email, what's free |

**Free tier:** Levels 1–2, Practice Trading, scenarios A and F, tests 1–2, journal, stats, challenges and the coach.
**Pro:** everything else (Levels 3–7, the Crypto Track, the Day, Swing and Crypto simulators, all scenarios and tests).
You can change the split in `js/config.js → free`.

## Step 1: payments (Lemon Squeezy, recommended)

Lemon Squeezy is a "merchant of record". It collects and pays sales tax and VAT worldwide for you, and it can issue **license keys** automatically. That means the app can unlock Pro without a server of your own.

1. Sign up at lemonsqueezy.com and create a store. Complete identity and payout verification.
2. Create a product called **Trade Mastery Pro**, priced as a single payment (the code assumes $29; set whatever you like).
3. In the product settings, turn on **License keys**. Set the activation limit to 3 and the expiry to never.
4. Copy the product's **checkout link** and its **product ID** (a number).
5. Open `js/config.js` and set:
   ```js
   provider: 'lemonsqueezy',
   checkoutUrl: 'https://YOURSTORE.lemonsqueezy.com/buy/xxxxxxxx',
   productId: 123456,
   price: '$29',
   supportEmail: 'you@yourdomain.com',
   ```
6. Make a test purchase in Lemon Squeezy's **test mode**. Then open the app, go to **Settings → Pro license → Upgrade / enter key**, paste the key from the receipt email and check that Pro unlocks.

Buyers get their key by email and paste it into the app. Refunds and disabled keys lock Pro again at the next weekly check.

## Step 2: hosting (free)

Use a host that can deploy from a **private** GitHub repo, so people can't simply copy your code:

- **Cloudflare Pages** or **Netlify**: "Import from GitHub", pick this repo and branch, leave the build command empty, set the output directory to `/`, then deploy.
- Add your own domain in the host's settings. Use HTTPS, which these hosts give you for free; the installable app needs it.

## Step 3: legal and business basics

- [ ] Fill in and get a lawyer to review `terms.html` and `privacy.html`. Financial-education products need a clear "not financial advice" disclaimer; it's already in the app, on the landing page and in the Terms.
- [ ] Never promise profits in your marketing. Regulators (FTC, FCA, ASIC and others) act on "learn to trade and get rich" claims.
- [ ] Check that the name "Trade Mastery" isn't trademarked in your country. Rename it in `js/config.js`, the page titles and `manifest.webmanifest` if it is.
- [ ] Set up a business entity and a support email address.
- [ ] Keep your refund promise (14 days on the landing page) the same as your Lemon Squeezy policy.

## Releasing an update

1. Make your changes.
2. In `sw.js`, bump `VERSION` (for example `tm-v2`) so installed apps pick up the new release.
3. Run `node tools/build.js` if you also distribute the single-file build.
4. Push. The host redeploys automatically.

## Know the limits

- **Client-side unlock.** The Pro check runs in the browser. A technical user could bypass it by editing the code. That's normal and acceptable for a low-priced app. If piracy ever becomes a real problem, move Pro content behind a server login (for example Supabase auth plus a Lemon Squeezy webhook).
- **No accounts or sync.** Progress lives in each browser. Export/Import moves it between devices. Cloud sync would need a backend.
- **App stores.** The installable web app works on iOS and Android without a store. Listing in the Apple or Google stores needs a wrapper (for example Capacitor), and they take 15–30% of sales and require their own in-app purchase systems instead of license keys.
