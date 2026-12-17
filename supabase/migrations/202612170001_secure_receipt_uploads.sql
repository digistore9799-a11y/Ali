begin;
revoke all on function public.check_order_rate_limit() from public, anon, authenticated, service_role;
grant execute on function public.check_order_rate_limit() to authenticator;
drop policy if exists "public can upload payment receipts" on storage.objects;
update storage.buckets set file_size_limit=2097152, allowed_mime_types=array['image/jpeg','image/png','image/webp'] where id='payment-receipts';
create table if not exists private.receipt_upload_rate_limits (
  client_ip inet not null,
  window_start timestamptz not null,
  request_count integer not null default 0,
  primary key (client_ip, window_start)
);
revoke all on table private.receipt_upload_rate_limits from public, anon, authenticated, authenticator, service_role;
create or replace function public.consume_receipt_upload_limit(p_client_ip text)
returns void language plpgsql security definer set search_path = ''
as $function$
declare
  v_ip inet;
  v_window timestamptz := date_trunc('hour', statement_timestamp());
  v_count integer;
begin
  if coalesce(btrim(p_client_ip), '') = '' then raise exception 'Client address is required'; end if;
  begin v_ip := btrim(p_client_ip)::inet;
  exception when others then raise exception 'Invalid client address'; end;
  insert into private.receipt_upload_rate_limits(client_ip, window_start, request_count)
  values (v_ip, v_window, 1)
  on conflict (client_ip, window_start)
  do update set request_count = private.receipt_upload_rate_limits.request_count + 1
  returning request_count into v_count;
  delete from private.receipt_upload_rate_limits
  where window_start < statement_timestamp() - interval '2 days';
  if v_count > 10 then raise exception 'Too many receipt uploads. Try again later.'; end if;
end;
$function$;
revoke all on function public.consume_receipt_upload_limit(text) from public, anon, authenticated, authenticator;
grant execute on function public.consume_receipt_upload_limit(text) to service_role;
notify pgrst, 'reload config';
commit;
