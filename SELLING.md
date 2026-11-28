# Selling Trade Mastery: setup guide

The code is ready to sell. What's left is creating three free accounts (Lemon Squeezy, Supabase and a host) and filling in one config file. Plan on an afternoon.

## How it works

| Page | What it is |
|---|---|
| `index.html` | Sales landing page with pricing, FAQ, "Log in" and "Start free" buttons |
| `app.html` | The app. It opens on a **sign-in / create-account screen**, then the dashboard |
| `terms.html`, `privacy.html` | **Draft** legal pages. Fill in the [BRACKETS] and get them reviewed |
| `manifest.webmanifest`, `sw.js` | Make it installable as an app on phones and desktops |
| `js/config.js` | **The one file you edit**: price, store link, account server, what's free |
| `supabase/` | The database setup and payment webhook for real accounts |

**Free plan:** Start Here, Levels 1–2, Practice Trading, scenarios A and F, tests 0–2, journal, stats, challenges and the coach.
**Pro:** everything else (Levels 3–7, the Crypto Track, the Day, Swing and Crypto simulators, all scenarios and tests).
You can change the split in `js/config.js → free`.

### Accounts: demo mode vs real accounts

- **Out of the box (demo mode):** sign-up and sign-in work, but accounts are stored on that one device only. Fine for testing. You can't see who bought Pro.
- **With Supabase (real accounts):** people sign up with email and password, progress syncs across devices, and Pro is stored on their account. You can see every buyer in your Supabase dashboard. Set this up before you launch.

How a purchase works with real accounts: the user signs in → clicks **Buy Pro** (their account is attached to the checkout automatically) → pays with Lemon Squeezy → Lemon Squeezy notifies your webhook → the webhook sets `is_pro = true` on their profile → the app unlocks Pro (instantly when they return to the tab, or via "I've paid: refresh my Pro status").

## Step 1: payments (Lemon Squeezy)

Lemon Squeezy is a "merchant of record": it collects and pays sales tax and VAT worldwide for you.

1. Sign up at lemonsqueezy.com and create a store. Complete identity and payout verification.
2. Create a product called **Trade Mastery Pro**, priced as a single payment (for example $29).
3. Copy the product's **checkout link** and **product ID**.
4. In `js/config.js` set:
   ```js
   provider: 'lemonsqueezy',
   checkoutUrl: 'https://YOURSTORE.lemonsqueezy.com/buy/xxxxxxxx',
   productId: 123456,
   price: '$29',
   supportEmail: 'you@yourdomain.com',
   ```

## Step 2: real accounts (Supabase, free tier)

1. Sign up at supabase.com and create a project. Pick a region near your customers.
2. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, and press **Run**.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key into `js/config.js`:
   ```js
   auth: {
     supabaseUrl: 'https://abcdefgh.supabase.co',
     supabaseAnonKey: 'eyJhbGciOi...',
   },
   ```
   The anon key is designed to be public. The database security rules in `schema.sql` stop anyone from giving themselves Pro.
4. **Authentication → URL Configuration:** set the Site URL to your website address (from Step 3) so confirmation and password-reset emails link back to you.
5. **Authentication → Emails:** customise the confirmation email if you like. With "Confirm email" on (the default), new users must click the link in their inbox before they can sign in, and the app tells them so.
6. **Deploy the payment webhook.** Install the Supabase CLI, then from this folder run:
   ```
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set LEMONSQUEEZY_WEBHOOK_SECRET=pick-a-long-random-string
   supabase functions deploy lemonsqueezy-webhook --no-verify-jwt
   ```
   It prints a URL like `https://YOUR_PROJECT_REF.functions.supabase.co/lemonsqueezy-webhook`.
7. In Lemon Squeezy, go to **Settings → Webhooks → +**. Paste that URL, use the same signing secret, and tick **order_created** and **order_refunded**.
8. Test it: make a test-mode purchase while signed in to a test account. The account should switch to Pro within seconds.

**Seeing who bought Pro:** Supabase → Table Editor → `profiles`, filtered to `is_pro = true`. Or run the query at the bottom of `schema.sql`. Lemon Squeezy's Orders page shows the payments.

To give someone Pro by hand (a friend, a support case): tick `is_pro` on their row in the `profiles` table.

## Step 3: hosting (free)

Use a host that can deploy from a **private** GitHub repo:

- **Cloudflare Pages** or **Netlify**: "Import from GitHub", pick this repo and branch, leave the build command empty, set the output directory to `/`, and deploy.
- Add your own domain and keep HTTPS on, which these hosts give you for free.

## Step 4: legal and business basics

- [ ] Fill in and get a lawyer to review `terms.html` and `privacy.html`. With real accounts you now store emails and progress in Supabase, so mention that in the Privacy Policy (the draft already includes a section).
- [ ] Never promise profits in your marketing.
- [ ] Check that the name "Trade Mastery" isn't trademarked in your country.
- [ ] Set up a business entity and a support email address.
- [ ] Keep your refund promise (14 days on the landing page) the same as your Lemon Squeezy policy.

## Releasing an update

1. Make your changes.
2. In `sw.js`, bump `VERSION` (for example `tm-v3`) so installed apps pick up the new release.
3. Run `node tools/build.js` if you also distribute the single-file build.
4. Push. The host redeploys automatically.

## Know the limits

- **Pro checks run in the browser.** With real accounts, Pro is stored safely on the server, but the lessons themselves ship with the website. A technical user could still dig the content out of the code. That's normal for a low-priced web app.
- **Demo mode isn't secure.** Demo accounts live in the browser, so anyone can see or wipe them. Switch on Supabase before launch.
- **App stores.** The installable web app works on iOS and Android without a store. Listing in the Apple or Google stores needs a wrapper (for example Capacitor), and they take 15–30% of sales.
