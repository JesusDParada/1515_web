-- Tighten Data API grants: block anonymous role completely and limit authenticated to DML
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

revoke all on all tables in schema public from authenticated;
revoke all on all sequences in schema public from authenticated;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Reporting views are read-only for authenticated callers (RLS still applies via security_invoker)
revoke insert, update, delete on public.v_client_balances from authenticated;
revoke insert, update, delete on public.v_financial_balances from authenticated;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
