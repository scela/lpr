-- Applied live via MCP on 7/12/2026 (migrations "player_claims_new_names" and "player_claims_trust_based").
-- Players not yet in the rankings can use a new name.
alter table player_claims alter column player_id drop not null;
alter table player_claims add column requested_name text;
alter table player_claims add constraint claim_has_target check (player_id is not null or length(trim(requested_name)) between 3 and 60);

-- Staff approval helper (kept; unused since linking became trust-based).
create function public.staff_approve_claim(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c player_claims; pid uuid; nm text;
begin
  if not private.is_admin() then raise exception 'Solo lo staff può farlo'; end if;
  select * into c from player_claims where user_id = p_user;
  if c is null then raise exception 'Richiesta non trovata'; end if;
  pid := c.player_id;
  if pid is null then
    nm := regexp_replace(trim(c.requested_name), '\s+', ' ', 'g');
    select id into pid from players where lower(name) = lower(nm) or lower(nm) = any (select lower(a) from unnest(aliases) a) limit 1;
    if pid is null then insert into players (name) values (nm) returning id into pid; end if;
  end if;
  update player_claims set player_id = pid, status = 'approved', decided_at = now() where user_id = p_user;
end $$;
revoke execute on function public.staff_approve_claim(uuid) from anon, public;
grant execute on function public.staff_approve_claim(uuid) to authenticated;

-- Trust-based linking (Francesco, 7/12): an account links itself to a name at once.
-- New names are created as players. Staff can still unlink afterwards.
create function public.claim_player(p_name text, p_new boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare pid uuid; nm text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'Devi accedere prima'; end if;
  if length(nm) < 3 or length(nm) > 60 then raise exception 'Scrivi nome e cognome'; end if;
  select id into pid from players where lower(name) = lower(nm) or lower(nm) = any (select lower(a) from unnest(aliases) a) limit 1;
  if pid is null then
    if not p_new then raise exception 'NOT_FOUND'; end if;
    insert into players (name) values (nm) returning id into pid;
  elsif exists (select 1 from player_claims where player_id = pid and status = 'approved' and user_id <> auth.uid()) then
    raise exception 'Questo nome è già collegato a un altro account: scrivi allo staff LPR';
  end if;
  insert into player_claims (user_id, player_id, status, decided_at) values (auth.uid(), pid, 'approved', now())
  on conflict (user_id) do update set player_id = excluded.player_id, requested_name = null, status = 'approved', decided_at = now();
  return pid;
end $$;
revoke execute on function public.claim_player(text, boolean) from anon, public;
grant execute on function public.claim_player(text, boolean) to authenticated;

-- A player can unlink their own account.
alter policy own_delete_pending on player_claims using (user_id = auth.uid());
