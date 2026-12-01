// Mercado Pago sólo redirige a URLs https. Esta función rebota al deep link de la app.
Deno.serve((req) => {
  const status = new URL(req.url).searchParams.get('status') ?? 'unknown';
  const allowed = ['success', 'pending', 'failure'];
  const safe = allowed.includes(status) ? status : 'unknown';
  return new Response(null, {
    status: 302,
    headers: { Location: `nuevazec://topup-result?status=${safe}` },
  });
});
