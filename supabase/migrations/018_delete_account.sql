-- 018: delete an account (by the user, or by the site owner). Results stay in the league history
-- (the player name is public league data); the profile photo is removed.
create or replace function private.drop_account(u uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_player uuid;
begin
  if exists (select 1 from public.admins where user_id = u and role = 'owner') then
    raise exception 'L''account del responsabile del sito non si può eliminare.';
  end if;
  select player_id into v_player from public.player_claims where user_id = u;
  if v_player is not null then update public.players set avatar_url = null where id = v_player; end if;
  delete from auth.users where id = u;
end $$;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Devi accedere prima.'; end if;
  perform private.drop_account(auth.uid());
end $$;

create or replace function public.owner_delete_account(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può eliminare gli account.'; end if;
  perform private.drop_account(p_user);
end $$;

revoke all on function private.drop_account(uuid), public.delete_my_account(), public.owner_delete_account(uuid) from public;
grant execute on function public.delete_my_account(), public.owner_delete_account(uuid) to authenticated;
