# Branded account emails (confirmation and password reset)

## Why this matters

Right now Supabase's built-in mailer sends account emails:

- They come from `noreply@mail.app.supabase.io`, say "powered by Supabase", and use a plain template.
- They're capped at **2 emails per hour for the whole site**, so the third person to sign up in an hour gets no email.
- On the free plan Supabase won't let us change the template without a custom sender. That rules out the
  "tap to confirm" link format the app already supports (`?th=…&tt=email`), which inbox link scanners
  can't use up.

The app already works around scanners: the sign-up tab signs itself in once the email is confirmed anywhere.
A custom sender still fixes the cap, the branding and the link format.

## Recommended: Resend free plan (no card)

Resend's free plan covers 3,000 emails a month, up to 100 a day. Your part takes about 10 minutes:

1. Create an account at https://resend.com, using support@trademastery.ca.
2. Go to **Domains → Add domain** and enter `trademastery.ca` (region: North America).
   Resend shows 3–4 DNS records: an MX and a TXT record on `send.trademastery.ca`, a DKIM TXT record on
   `resend._domainkey`, and optionally DMARC.
3. In Cloudflare go to **trademastery.ca → DNS → Add record** and copy each one exactly. Set every record to **DNS only**
   (grey cloud). These records live on a `send.` subdomain, so they don't touch the existing support@ mailbox.
4. Back in Resend, click **Verify**. It usually passes within minutes.
5. In Resend, go to **API Keys → Create** with permission **Sending access**, limited to `trademastery.ca`.
6. In Supabase go to **Authentication → Emails → SMTP Settings → Enable custom SMTP** and enter:
   - Host `smtp.resend.com`, port `465`, username `resend`, password = the API key from step 5
   - Sender email `hello@trademastery.ca`, sender name `Trade Mastery`
7. In Supabase go to **Authentication → Rate limits** and raise "emails per hour" to 30.

Then tell Claude "SMTP is on". Claude will switch both templates to the branded tap-to-confirm versions
(already written: `tools/email-templates.json`) and run one live test.

## Keep marketing email separate

Use this sender **only** for account emails: confirm, reset, and later "your Pro is active".
If you send a newsletter later, use a different tool and a different subdomain (for example
`news.trademastery.ca`), with an unsubscribe link and consent as Canada's anti-spam law (CASL) requires.
That way spam complaints about marketing can't block sign-up emails.
