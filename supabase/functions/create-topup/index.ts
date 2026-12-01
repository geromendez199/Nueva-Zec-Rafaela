// Crea una preferencia de Checkout Pro de Mercado Pago para cargar saldo.
// Checkout Pro permite pagar con dinero en cuenta, tarjeta de débito y crédito.
import { createClient } from 'npm:@supabase/supabase-js@2';

const MP_TOKEN = Deno.env.get('MP_ACCESS_TOKEN')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  // Identificar al usuario con SU token (nunca confiar en un user_id del body)
  const supabase = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) return json({ error: 'No autenticado' }, 401);
  const user = userData.user;

  const { amount_cents } = await req.json().catch(() => ({}));
  const { data: cfg } = await supabase.from('app_config').select('*').eq('id', 1).single();
  if (!cfg) return json({ error: 'Configuración no disponible' }, 500);

  if (!Number.isInteger(amount_cents) || amount_cents < cfg.min_topup_cents || amount_cents > cfg.max_topup_cents) {
    return json({ error: `El monto debe estar entre $${cfg.min_topup_cents / 100} y $${cfg.max_topup_cents / 100}` }, 400);
  }

  const base = `${SUPABASE_URL}/functions/v1`;
  const preference = {
    items: [
      {
        id: 'saldo-zec',
        title: 'Carga de saldo · Nueva ZEC Rafaela',
        quantity: 1,
        currency_id: 'ARS',
        unit_price: amount_cents / 100,
      },
    ],
    external_reference: user.id,
    notification_url: `${base}/mp-webhook`,
    back_urls: {
      success: `${base}/topup-return?status=success`,
      pending: `${base}/topup-return?status=pending`,
      failure: `${base}/topup-return?status=failure`,
    },
    auto_return: 'approved',
    statement_descriptor: 'ZEC RAFAELA',
  };

  const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { Authorization: `Bearer ${MP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(preference),
  });
  const data = await res.json();
  if (!res.ok) {
    console.error('MP preference error', res.status, data);
    return json({ error: 'No se pudo iniciar el pago' }, 502);
  }
  return json({ init_point: data.init_point, preference_id: data.id });
});
