-- Owner-only: the email choices of every account (Impostazioni › Email), for the admin panel "Email"
-- that shows who receives each kind of email. Read-only; flags live in auth.users.raw_user_meta_data.
create or replace function public.owner_mail_prefs()
returns table(user_id uuid, prefs jsonb)
language sql security definer set search_path = public
as $$
  select u.id, jsonb_strip_nulls(jsonb_build_object(
    'no_news', u.raw_user_meta_data->'no_news', 'no_mail', u.raw_user_meta_data->'no_mail',
    'no_myreport', u.raw_user_meta_data->'no_myreport', 'no_report', u.raw_user_meta_data->'no_report',
    'no_reminder', u.raw_user_meta_data->'no_reminder'))
  from auth.users u
  where private.is_owner();
$$;
revoke execute on function public.owner_mail_prefs() from anon, public;
grant execute on function public.owner_mail_prefs() to authenticated;
