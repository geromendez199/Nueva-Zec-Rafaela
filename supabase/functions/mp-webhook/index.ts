// Webhook de Mercado Pago: confirma el pago consultando la API de MP y acredita el saldo.
// Seguridad: (1) firma x-signature con MP_WEBHOOK_SECRET, (2) el estado y el monto se leen
// de la API de MP (no del body del webhook), (3) idempotencia por mp_payment_id en la base.
import { createClient } from 'npm:@supabase/supabase-js@2';

const MP_TOKEN = Deno.env.get('MP_ACCESS_TOKEN')!;
const MP_SECRET = Deno.env.get('MP_WEBHOOK_SECRET')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

async function hmacHex(key: string, data: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function validSignature(req: Request, dataId: string): Promise<boolean> {
  const header = req.headers.get('x-signature');
  const requestId = req.headers.get('x-request-id') ?? '';
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.trim().split('=') as [string, string]));
  const ts = parts['ts'];
  const v1 = parts['v1'];
  if (!ts || !v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const expected = await hmacHex(MP_SECRET, manifest);
  return expected === v1;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');

  const url = new URL(req.url);
  const body = await req.json().catch(() => ({}));
  const type = body.type ?? url.searchParams.get('type') ?? url.searchParams.get('topic');
  const dataId = String(body?.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '');

  if (type !== 'payment' || !dataId) return new Response('ignored');

  if (!(await validSignature(req, dataId))) {
    console.warn('Firma inválida en webhook de MP');
    return new Response('invalid signature', { status: 401 });
  }

  const res = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, {
    headers: { Authorization: `Bearer ${MP_TOKEN}` },
  });
  if (!res.ok) return new Response('payment lookup failed', { status: 502 }); // MP reintenta
  const payment = await res.json();

  if (payment.status !== 'approved') return new Response('not approved'); // se acredita cuando llegue "approved"

  const userId: string | undefined = payment.external_reference;
  const amountCents = Math.round(Number(payment.transaction_amount) * 100);
  if (!userId || !Number.isFinite(amountCents) || amountCents <= 0) {
    console.error('Pago sin external_reference/monto válido', dataId);
    return new Response('bad payment', { status: 200 });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY);
  const { error } = await admin.rpc('credit_wallet', {
    p_user_id: userId,
    p_amount_cents: amountCents,
    p_mp_payment_id: String(payment.id),
  });
  if (error) {
    console.error('credit_wallet error', error);
    return new Response('credit failed', { status: 500 }); // MP reintenta
  }
  return new Response('ok');
});
