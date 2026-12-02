/* TRADE MASTERY — product & store configuration.
   This is the ONE file to edit when you set up selling. See SELLING.md. */
window.TM_CONFIG = {
  productName: 'Trade Mastery',

  /* ---- Pricing shown on the landing page and upgrade screen ---- */
  price: '$20 CAD',
  priceNote: 'one-time payment · lifetime access · all future updates',

  /* ---- Store ----
     provider: 'stripe'  → checkoutUrl is your Stripe Payment Link, e.g. 'https://buy.stripe.com/xxxxxxxx'.
                           Needs real accounts (auth below), because Pro is saved on the buyer's account.
               'lemonsqueezy' → legacy (Lemon Squeezy closed to new sellers in Nov 2026).
               'none' → paywall shows "coming soon"; nothing can be bought yet.
     productId: only used by 'lemonsqueezy'. */
  provider: 'stripe',
  checkoutUrl: 'https://buy.stripe.com/test_8x28wRflje61c76fkdcAo00', // TEST MODE link: swap for the live link before launch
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
  supportEmail: 'hassanalmosawi7358@gmail.com',

  /* ---- Accounts ----
     Leave empty for DEMO accounts (saved on each device only, nothing to set up).
     Fill in both to switch on real online accounts with Supabase (see SELLING.md, step 2). */
  auth: {
    supabaseUrl: 'https://ssmoewvwvstfnjswliih.supabase.co',
    supabaseAnonKey: 'sb_publishable_-ltkOzsgehIUd9ek8k4lEQ_QgqxNaAb', // publishable key from Supabase → Project Settings → API (safe to publish)
  },

  /* ---- What is free ----
     Everything not listed here needs Pro. */
  free: {
    lessonLevels: [0, 1, 2], // Academy levels that are free
    scenarios: ['A', 'F'], // free market scenarios
    testLevels: [0, 1, 2], // free knowledge tests
    views: ['home', 'academy', 'practice', 'portfolio', 'challenges', 'achievements', 'journal', 'tests', 'scenarios', 'lesson'],
  },
};
