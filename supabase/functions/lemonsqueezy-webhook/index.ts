// TRADE MASTERY — Lemon Squeezy → Supabase webhook (Supabase Edge Function, Deno).
// When someone pays, Lemon Squeezy calls this URL and we mark THEIR account as Pro.
// Refunds switch Pro off again.
//
// Deploy:   supabase functions deploy lemonsqueezy-webhook --no-verify-jwt
// Secret:   supabase secrets set LEMONSQUEEZY_WEBHOOK_SECRET=the-signing-secret-you-typed-in-lemon-squeezy
// (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided to Edge Functions automatically.)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const encoder = new TextEncoder();

async function validSignature(body: string, signature: string, secret: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  const hex = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (hex.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('LEMONSQUEEZY_WEBHOOK_SECRET');
  if (!secret) return new Response('Webhook secret not configured', { status: 500 });

  const body = await req.text();
  const signature = req.headers.get('X-Signature') ?? '';
  if (!(await validSignature(body, signature, secret))) return new Response('Invalid signature', { status: 401 });

  const event = JSON.parse(body);
  const name: string = event?.meta?.event_name ?? '';
  const userId: string | undefined = event?.meta?.custom_data?.user_id;
  const attrs = event?.data?.attributes ?? {};
  const email: string | undefined = (attrs.user_email ?? '').toLowerCase() || undefined;
  const orderId = String(event?.data?.id ?? '');

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  let update: Record<string, unknown> | null = null;
  if (name === 'order_created' && attrs.status === 'paid') update = { is_pro: true, pro_since: new Date().toISOString(), order_id: orderId };
  if (name === 'order_refunded') update = { is_pro: false };
  if (!update) return new Response('Ignored: ' + name, { status: 200 });

  // Prefer the account id passed through the checkout link; fall back to the buyer's email.
  let query = admin.from('profiles').update(update);
  query = userId ? query.eq('id', userId) : query.eq('email', email ?? '__none__');
  const { data, error } = await query.select('id');
  if (error) return new Response('Database error: ' + error.message, { status: 500 });
  if (!data || !data.length) return new Response('No matching account (user ' + userId + ', email ' + email + ')', { status: 200 });
  return new Response('OK', { status: 200 });
});
