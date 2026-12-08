-- Owner can confirm a user's email by hand (when the confirmation email does not arrive).
create or replace function public.owner_confirm_email(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not private.is_owner() then raise exception 'Solo il responsabile può farlo'; end if;
  update auth.users set email_confirmed_at = now() where id = p_user and email_confirmed_at is null;
end $$;
revoke all on function public.owner_confirm_email(uuid) from public, anon;
grant execute on function public.owner_confirm_email(uuid) to authenticated;
