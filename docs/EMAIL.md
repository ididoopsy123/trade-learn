# Branded account emails (confirmation and password reset)

**Status (Dec 7, 2026): live.** Resend verified trademastery.ca. Supabase sends from
"Trade Mastery <hello@trademastery.ca>" through Resend SMTP, using the tap-to-confirm templates, with a limit of 30 emails an hour.
Live phone test passed: the email landed in Gmail's inbox, it stayed unconfirmed until the button was tapped, then lesson 2 opened
with lesson 1 complete and saved to the account. The support@ inbox (Cloudflare Email Routing on the root domain) is unchanged.
Left for you: delete the `claude-setup-full` key (and the first sending-only key, if you made one) in Resend → API Keys. Keep `supabase-smtp`.

## Why this matters

Right now Supabase's built-in mailer sends account emails:

- They come from `noreply@mail.app.supabase.io`, say "powered by Supabase", and use a plain template.
- They're capped at **2 emails per hour for the whole site**, so the third person to sign up in an hour gets no email.
- On the free plan Supabase won't let us change the template without a custom sender. That rules out the
  "tap to confirm" link format the app already supports (`?th=…&tt=email`), which inbox link scanners
  can't use up.

The app already works around scanners: the sign-up tab signs itself in once the email is confirmed anywhere.
A custom sender still fixes the cap, the branding and the link format.

## Setup: Resend free plan (no card)

Resend's free plan covers 3,000 emails a month (100 a day). Its records go on `send.trademastery.ca` and
`resend._domainkey`, so the existing support@ mailbox (MX on the root domain) is untouched.

**Your part (needs your login):**

1. Sign up at https://resend.com with support@trademastery.ca.
2. **API Keys → Create API key**: name `claude-setup`, permission **Full access**. Paste it into the secure
   "Resend API key" form Claude opens (never into chat).
3. When Claude sends the DNS records: Cloudflare → trademastery.ca → **DNS → Records → Add record**, one
   per record, each set to **DNS only** (grey cloud). If Resend's domain page offers to configure Cloudflare
   automatically, that does the same thing.

**Claude's part** (`tools/setup_email.py`, which never prints a key):

- `domain`: adds trademastery.ca to Resend and prints the exact DNS records;
- `verify`: checks them;
- `smtp`: creates a sending-only key limited to trademastery.ca and switches Supabase to Resend SMTP
  (sender `hello@trademastery.ca`, name "Trade Mastery");
- `templates`: installs the branded tap-to-confirm templates (`tools/email-templates.json`) and raises the
  limit from 2 to 30 emails an hour;
- then one live test on a phone.

Afterwards, delete the `claude-setup` key in Resend (the sending-only `supabase-smtp` key stays).

## Keep marketing email separate

Use this sender **only** for account emails: confirm, reset, and later "your Pro is active".
If you send a newsletter later, use a different tool and a different subdomain (for example
`news.trademastery.ca`), with an unsubscribe link and consent as Canada's anti-spam law (CASL) requires.
That way spam complaints about marketing can't block sign-up emails.
