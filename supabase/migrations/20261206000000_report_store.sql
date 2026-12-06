begin;

create table public.glyphin_reports (
  registry text not null check (registry ~ '^0x[0-9a-f]{40}$'),
  id text not null check (id ~ '^0x[0-9a-f]{64}$'),
  updated timestamptz not null,
  content jsonb not null,
  primary key (registry, id)
);

create index glyphin_report_listing on public.glyphin_reports (registry, updated desc, id desc);

create table public.glyphin_report_payments (
  registry text not null check (registry ~ '^0x[0-9a-f]{40}$'),
  payment_key text not null check (payment_key ~ '^0x[0-9a-f]{64}$'),
  report text not null check (report ~ '^0x[0-9a-f]{64}$'),
  payer text not null check (payer ~ '^0x[0-9a-f]{40}$'),
  valid_until bigint not null,
  proof text not null,
  transaction_hash text unique check (transaction_hash ~ '^0x[0-9a-f]{64}$'),
  expires_at bigint,
  check (expires_at is null or transaction_hash is not null),
  primary key (registry, payment_key)
);

create index glyphin_report_access on public.glyphin_report_payments (registry, report, payer, expires_at);

alter table public.glyphin_reports enable row level security;
alter table public.glyphin_report_payments enable row level security;
revoke all on public.glyphin_reports, public.glyphin_report_payments from public, anon, authenticated;
grant select, insert on public.glyphin_reports to service_role;
grant select, insert, update, delete on public.glyphin_report_payments to service_role;

create function public.glyphin_reserve_report_payment(
  p_registry text, p_key text, p_report text, p_payer text, p_valid_until bigint, p_proof text
)
returns table (first_attempt boolean, transaction_hash text, expires_at bigint)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  now_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  inserted integer;
begin
  -- One checkout may be in progress for the same buyer and report across app servers.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_registry || p_report || p_payer, 0));
  insert into public.glyphin_report_payments (registry, payment_key, report, payer, valid_until, proof)
  select p_registry, p_key, p_report, p_payer, p_valid_until, p_proof
  where not exists (
    select 1 from public.glyphin_report_payments as payment
    where payment.registry = p_registry and payment.report = p_report and payment.payer = p_payer
      and (payment.expires_at > now_ms or (payment.expires_at is null
        and (payment.transaction_hash is not null or payment.valid_until > now_ms - 120000)))
  )
  on conflict (registry, payment_key) do nothing;
  get diagnostics inserted = row_count;

  return query select inserted = 1, payment.transaction_hash, payment.expires_at
  from public.glyphin_report_payments as payment
  where payment.registry = p_registry and payment.payment_key = p_key and payment.report = p_report and payment.payer = p_payer;
end;
$$;

revoke all on function public.glyphin_reserve_report_payment(text, text, text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.glyphin_reserve_report_payment(text, text, text, text, bigint, text) to service_role;

create function public.glyphin_record_report_payment(p_registry text, p_key text, p_hash text, p_expiry bigint)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_expiry is null then
    update public.glyphin_report_payments set transaction_hash = p_hash
    where registry = p_registry and payment_key = p_key and (transaction_hash is null or transaction_hash = p_hash);
  else
    update public.glyphin_report_payments set expires_at = p_expiry, proof = ''
    where registry = p_registry and payment_key = p_key and transaction_hash = p_hash
      and (expires_at is null or expires_at = p_expiry);
  end if;
  return found;
exception when unique_violation then
  return false;
end;
$$;

revoke all on function public.glyphin_record_report_payment(text, text, text, bigint) from public, anon, authenticated;
grant execute on function public.glyphin_record_report_payment(text, text, text, bigint) to service_role;

commit;
