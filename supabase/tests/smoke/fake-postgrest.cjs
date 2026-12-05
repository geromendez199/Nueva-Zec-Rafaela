// Stand-in local de los endpoints de PostgREST que usa register-citizen.
// Ejecuta el RPC con rol service_role contra PostgreSQL real. No es Supabase.
// Mini PostgREST: sólo los endpoints que usa register-citizen. Ejecuta contra PostgreSQL real con rol service_role.
const http = require('http');
const { Client } = require('pg');
const PORT = 54400;
// Conexión desde el entorno (PGHOST/PGPORT/PGUSER/PGPASSWORD); la base la fija el script de smoke.
const pgc = () => new Client({
  host: process.env.PGHOST || '/tmp',
  port: Number(process.env.PGPORT || 54329),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || undefined,
  database: process.env.SMOKE_DB || 'zec_smoke',
});
const readBody = (req) => new Promise((res) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => res(d)); });
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const c = pgc(); await c.connect();
  const send = (status, body, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(body == null ? '' : JSON.stringify(body)); };
  try {
    await c.query('set role service_role');
    if (url.pathname === '/rest/v1/signup_attempts' && req.method === 'HEAD') {
      const ip = url.searchParams.get('ip_hash').replace('eq.', '');
      const since = url.searchParams.get('created_at').replace('gte.', '');
      const r = await c.query('select count(*)::int n from public.signup_attempts where ip_hash=$1 and created_at>=$2', [ip, since]);
      return send(200, null, { 'Content-Range': `0-0/${r.rows[0].n}` });
    }
    if (url.pathname === '/rest/v1/signup_attempts' && req.method === 'POST') {
      const b = JSON.parse(await readBody(req));
      await c.query('insert into public.signup_attempts (ip_hash) values ($1)', [b.ip_hash]);
      return send(201, null);
    }
    if (url.pathname.startsWith('/rest/v1/rpc/register_citizen') && req.method === 'POST') {
      const b = JSON.parse(await readBody(req));
      try {
        await c.query('select public.register_citizen($1,$2,$3,$4,$5)', [b.p_dni, b.p_password, b.p_full_name, b.p_phone, b.p_plate]);
        return send(200, null);
      } catch (e) {
        return send(400, { code: e.code, message: e.message, details: null, hint: null });
      }
    }
    send(404, { message: 'no route ' + url.pathname });
  } catch (e) { send(500, { message: String(e.message) }); }
  finally { await c.end(); }
}).listen(PORT, () => console.log('fake postgrest on', PORT));
