-- Owner links a player name to any account (Iscritti tab). Applied 8/12/2026 via execute_sql.
create or replace function public.owner_link_player(p_user uuid, p_name text, p_new boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare pid uuid; nm text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if not private.is_owner() then raise exception 'Solo il responsabile può collegare i nomi'; end if;
  if length(nm) < 3 or length(nm) > 60 then raise exception 'Scrivi nome e cognome'; end if;
  select id into pid from players where lower(name) = lower(nm) or lower(nm) = any (select lower(a) from unnest(aliases) a) limit 1;
  if pid is null then
    if not p_new then raise exception 'NOT_FOUND'; end if;
    insert into players (name) values (nm) returning id into pid;
  end if;
  -- The owner decides: the name moves to this account if another one had it.
  delete from player_claims where player_id = pid and user_id <> p_user;
  insert into player_claims (user_id, player_id, status, decided_at) values (p_user, pid, 'approved', now())
  on conflict (user_id) do update set player_id = excluded.player_id, requested_name = null, status = 'approved', decided_at = now();
  return pid;
end $$;
revoke all on function public.owner_link_player(uuid, text, boolean) from public, anon;
grant execute on function public.owner_link_player(uuid, text, boolean) to authenticated;
