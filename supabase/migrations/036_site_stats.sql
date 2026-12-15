-- 036: community numbers for the menu (his request 15/12): confirmed accounts and accounts active in the last hour
-- (a signed-in browser refreshes its session about every hour). Only two counts are public, no personal data.
create or replace function public.site_stats() returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select jsonb_build_object(
    'members', (select count(*) from auth.users where email_confirmed_at is not null),
    'online', (select count(distinct user_id) from auth.sessions
               where coalesce(refreshed_at, updated_at, created_at) > now() - interval '1 hour'));
$$;
revoke all on function public.site_stats() from public;
grant execute on function public.site_stats() to anon, authenticated;
