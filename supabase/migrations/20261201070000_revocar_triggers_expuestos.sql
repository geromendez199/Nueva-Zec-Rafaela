-- Las funciones de trigger no deben ejecutarse vía RPC. Los triggers se disparan sin EXECUTE para el rol que escribe.
revoke all on function public._audit_infraction() from public, anon, authenticated;
revoke all on function public._audit_role() from public, anon, authenticated;
