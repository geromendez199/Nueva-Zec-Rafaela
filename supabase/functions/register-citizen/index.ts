// Alta de ciudadanos con límite de intentos por IP (hash). Llama a register_citizen con service_role.
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  SIGNUP_WINDOW_MS,
  clientIp,
  hashIp,
  isRateLimited,
  validateSignupBody,
} from '../_shared/signup-limit.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
// Sal del hash de IP: IP_HASH_SALT si está definida; si no, la service key (secreta, inyectada por Supabase).
const IP_HASH_SALT = Deno.env.get('IP_HASH_SALT') ?? SERVICE_KEY;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return json({ error: 'Datos inválidos' }, 400);
  }
  const check = validateSignupBody(parsed);
  if (!check.ok) return json({ error: check.error }, 400);

  // Sin IP identificable se usa un balde compartido: más restrictivo, nunca más permisivo.
  const ipHash = await hashIp(clientIp(req.headers) ?? 'desconocida', IP_HASH_SALT);
  const since = new Date(Date.now() - SIGNUP_WINDOW_MS).toISOString();

  const { count, error: countErr } = await admin
    .from('signup_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .gte('created_at', since);
  if (countErr) {
    console.error('signup_attempts count failed', countErr.code);
    return json({ error: 'No pudimos crear la cuenta. Intentá de nuevo.' }, 500);
  }
  if (isRateLimited(count ?? 0)) {
    return json({ error: 'Hiciste demasiados intentos. Probá de nuevo en una hora.' }, 429);
  }

  // Se registra el intento antes de procesarlo: los fallos de validación también cuentan.
  const { error: insertErr } = await admin.from('signup_attempts').insert({ ip_hash: ipHash });
  if (insertErr) {
    console.error('signup_attempts insert failed', insertErr.code);
    return json({ error: 'No pudimos crear la cuenta. Intentá de nuevo.' }, 500);
  }

  const v = check.value;
  const { error } = await admin.rpc('register_citizen', {
    p_dni: v.dni,
    p_password: v.password,
    p_full_name: v.fullName,
    p_phone: v.phone,
    p_plate: v.plate,
  });
  if (error) {
    // Los RAISE de register_citizen son mensajes de validación pensados para el usuario (P0001).
    if (error.code === 'P0001') return json({ error: error.message }, 422);
    console.error('register_citizen failed', error.code);
    return json({ error: 'No pudimos crear la cuenta. Intentá de nuevo.' }, 500);
  }
  return json({ ok: true }, 201);
});
