// TRADE MASTERY — Stripe → Supabase webhook (Supabase Edge Function, Deno).
// When someone pays through your Stripe Payment Link, Stripe calls this URL and we mark THEIR account as Pro.
// Refunds switch Pro off again.
//
// Deploy:   supabase functions deploy stripe-webhook --no-verify-jwt
// Secret:   supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...   (only the webhook signing secret is needed)
// (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided to Edge Functions automatically.)

import Stripe from 'https://esm.sh/stripe@14.25.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

// Verifying a webhook signature needs only the signing secret, never your Stripe API key.
const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || 'sk_not_needed_for_signature_checks', { apiVersion: '2023-10-16', httpClient: Stripe.createFetchHttpClient() });
const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!secret) return new Response('Webhook secret not configured', { status: 500 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, req.headers.get('Stripe-Signature') ?? '', secret, undefined, cryptoProvider);
  } catch (e) {
    return new Response('Invalid signature: ' + (e as Error).message, { status: 400 });
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.payment_status !== 'paid') return new Response('Not paid yet', { status: 200 });
    const userId = s.client_reference_id ?? undefined; // set by the app's Buy button
    const email = (s.customer_details?.email ?? '').toLowerCase() || undefined;
    const update = { is_pro: true, pro_since: new Date().toISOString(), order_id: String(s.payment_intent ?? s.id) };
    let q = admin.from('profiles').update(update);
    q = userId ? q.eq('id', userId) : q.eq('email', email ?? '__none__');
    const { data, error } = await q.select('id');
    if (error) return new Response('Database error: ' + error.message, { status: 500 });
    if (!data?.length) return new Response('No matching account (user ' + userId + ', email ' + email + ')', { status: 200 });
    return new Response('OK: Pro granted', { status: 200 });
  }

  if (event.type === 'charge.refunded') {
    const c = event.data.object as Stripe.Charge;
    if (!c.refunded) return new Response('Partial refund ignored', { status: 200 });
    const { error } = await admin.from('profiles').update({ is_pro: false }).eq('order_id', String(c.payment_intent));
    if (error) return new Response('Database error: ' + error.message, { status: 500 });
    return new Response('OK: Pro removed', { status: 200 });
  }

  return new Response('Ignored: ' + event.type, { status: 200 });
});
