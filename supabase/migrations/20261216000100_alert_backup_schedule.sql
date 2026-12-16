-- Backup for the day's alerts: at 19:00 KST the database calls the send route once
-- more, in case the Muse job stopped. Alerts already sent are not sent again.
-- Before running this, store the same value as the site's ALERTS_SEND_TOKEN:
--   select vault.create_secret('<token>', 'alerts_send_token');
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'alerts_send_token') then
    raise exception 'Create the Vault secret alerts_send_token first';
  end if;
end;
$$;

select cron.schedule(
  'zipalim-alert-backup',
  '0 10 * * *',
  $$
  select net.http_post(
    url := 'https://zipalim.app/api/alerts/send',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'alerts_send_token'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  $$
);
