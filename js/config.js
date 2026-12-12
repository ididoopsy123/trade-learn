/* TRADE MASTERY — product & store configuration.
   This is the ONE file to edit when you set up selling. See SELLING.md. */
window.TM_CONFIG = {
  productName: 'Trade Mastery',

  /* ---- Pricing shown on the landing page and upgrade screen ---- */
  price: '$20 CAD',
  priceNote: 'one-time payment · lifetime access · all future updates',
  // Stripe adds sales tax at checkout (e.g. 13% HST in Ontario: $20 → $22.60). Say so up front so checkout holds no surprise.
  taxNote: 'plus sales tax where it applies, shown at checkout',

  /* ---- Store ----
     provider: 'stripe'  → checkoutUrl is your Stripe Payment Link, e.g. 'https://buy.stripe.com/xxxxxxxx'.
                           Needs real accounts (auth below), because Pro is saved on the buyer's account.
               'lemonsqueezy' → legacy (Lemon Squeezy closed to new sellers in Nov 2026).
               'none' → paywall shows "coming soon"; nothing can be bought yet.
     productId: only used by 'lemonsqueezy'. */
  provider: 'stripe',
  checkoutUrl: 'https://buy.stripe.com/28E4gyao62JNcV6aOV8og00', // LIVE payment link ($20 CAD)
  productId: null,

  /* Promo codes that unlock Pro on the device they are typed into (for you, testers, giveaways).
     Only SHA-256 hashes are stored here, so the codes can't be read from the website.
     To remove a code, delete its line. To make a new one, ask Claude or see SELLING.md. */
  promoCodeHashes: [
    '9ceb076a55b082aaa268965d875160e5c20823f4bd4578fdae12811a1bde6224', // owner code (created Nov 2026)
  ],

  /* How many devices one license key can activate (set the same limit in Lemon Squeezy). */
  activationLimitNote: 'Pro is linked to your account and works on all your devices.',

  /* Support contact shown to buyers (plain text, shown on the page). */
  supportEmail: 'support@trademastery.ca',

  /* ---- Accounts ----
     Leave empty for DEMO accounts (saved on each device only, nothing to set up).
     Fill in both to switch on real online accounts with Supabase (see SELLING.md, step 2). */
  auth: {
    supabaseUrl: 'https://ssmoewvwvstfnjswliih.supabase.co',
    supabaseAnonKey: 'sb_publishable_-ltkOzsgehIUd9ek8k4lEQ_QgqxNaAb', // publishable key from Supabase → Project Settings → API (safe to publish)
  },

  /* ---- Funnel analytics (js/core/track.js) ----
     First-party, cookie-free step counts saved to the Supabase table public.events (see supabase/schema.sql).
     Keep this false until the Privacy Policy says you collect them. See docs/FUNNEL.md. */
  analytics: { enabled: true, table: 'events' },

  /* ---- What is free ----
     Everything not listed here needs Pro. */
  free: {
    lessonLevels: [0, 1, 2], // Academy levels that are free
    scenarios: ['A', 'F'], // free market scenarios
    testLevels: [0, 1, 2], // free knowledge tests
    views: ['home', 'academy', 'practice', 'guided', 'portfolio', 'challenges', 'achievements', 'journal', 'tests', 'scenarios', 'lesson', 'challenge', 'leaderboard'],
  },
};
