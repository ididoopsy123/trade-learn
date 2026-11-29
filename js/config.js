/* TRADE MASTERY — product & store configuration.
   This is the ONE file to edit when you set up selling. See SELLING.md. */
window.TM_CONFIG = {
  productName: 'Trade Mastery',

  /* ---- Pricing shown on the landing page and upgrade screen ---- */
  price: '$29',
  priceNote: 'one-time payment · lifetime access · all future updates',

  /* ---- Store ----
     provider: 'lemonsqueezy' (recommended: handles worldwide sales tax and issues license keys)
               or 'none' (paywall shows "coming soon"; nothing can be bought yet).
     checkoutUrl: your Lemon Squeezy checkout link, e.g. 'https://YOURSTORE.lemonsqueezy.com/buy/xxxxxxxx'
     productId:   your Lemon Squeezy product ID (number). Keys from any other product are rejected. */
  provider: 'none',
  checkoutUrl: '',
  productId: null,

  /* How many devices one license key can activate (set the same limit in Lemon Squeezy). */
  activationLimitNote: 'Use your key on up to 3 devices.',

  /* Support contact shown to buyers (plain text, shown on the page). */
  supportEmail: 'support@example.com',

  /* ---- Accounts ----
     Leave empty for DEMO accounts (saved on each device only, nothing to set up).
     Fill in both to switch on real online accounts with Supabase (see SELLING.md, step 2). */
  auth: {
    supabaseUrl: '', // e.g. 'https://abcdefgh.supabase.co'
    supabaseAnonKey: '', // the "anon public" key from Supabase → Project Settings → API (safe to publish)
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
