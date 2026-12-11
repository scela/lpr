-- 026: players set the deck name (archetype) when they publish a list.
-- A name not yet known becomes a new archetype (the staff can merge it later in Archetipi).
alter table public.archive_decklists add column if not exists deck_name text;

create or replace function private.archetype_for(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare nm text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'); v text;
begin
  if length(nm) < 2 or length(nm) > 60 then raise exception 'Nome del mazzo non valido.'; end if;
  select id into v from public.archetypes where lower(name) = lower(nm)
    or lower(nm) = any (select lower(a) from unnest(aliases) a) limit 1;
  if v is not null then return v; end if;
  v := trim(both '-' from lower(regexp_replace(nm, '[^a-zA-Z0-9]+', '-', 'g')));
  if v = '' then raise exception 'Nome del mazzo non valido.'; end if;
  while exists (select 1 from public.archetypes where id = v) loop v := v || '-x'; end loop;
  insert into public.archetypes (id, name) values (v, nm);
  return v;
end $$;

drop function if exists public.set_decklist(uuid, uuid, text, jsonb, jsonb);
drop function if exists public.set_archive_decklist(text, text, int, text, text, jsonb, jsonb);

create or replace function public.set_decklist(p_event uuid, p_player uuid, p_raw text, p_main jsonb default '[]', p_side jsonb default '[]', p_deck text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_store text; c jsonb;
begin
  if auth.uid() is null then raise exception 'Accedi per pubblicare una lista.'; end if;
  select store_id into v_store from public.events where id = p_event;
  if v_store is null then raise exception 'Tappa non trovata.'; end if;
  if not exists (select 1 from public.results where event_id = p_event and player_id = p_player) then
    raise exception 'Questo giocatore non ha giocato la tappa.'; end if;
  if not (private.can_edit_tappe(v_store) or exists (select 1 from public.player_claims
      where user_id = auth.uid() and player_id = p_player and status = 'approved')) then
    raise exception 'Puoi pubblicare solo le tue liste.'; end if;
  if coalesce(trim(p_deck), '') <> '' then
    update public.results set archetype_id = private.archetype_for(p_deck) where event_id = p_event and player_id = p_player;
  end if;
  if coalesce(trim(p_raw), '') = '' then
    delete from public.decklists where event_id = p_event and player_id = p_player; return;
  end if;
  if jsonb_typeof(p_main) <> 'array' or jsonb_typeof(p_side) <> 'array'
     or jsonb_array_length(p_main) > 80 or jsonb_array_length(p_side) > 30 then raise exception 'Lista non valida.'; end if;
  for c in select * from jsonb_array_elements(p_main || p_side) loop
    if coalesce((c->>'q')::int, 0) not between 1 and 99 or length(coalesce(c->>'n', '')) not between 1 and 200
       or coalesce(c->>'img', '') !~ '^https://cards\.scryfall\.io/' then raise exception 'Lista non valida.'; end if;
  end loop;
  insert into public.decklists (event_id, player_id, raw, main, side, updated_by, updated_at)
    values (p_event, p_player, trim(p_raw), p_main, p_side, auth.uid(), now())
  on conflict (event_id, player_id) do update set raw = excluded.raw, main = excluded.main, side = excluded.side,
    updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function public.set_decklist(uuid, uuid, text, jsonb, jsonb, text) from public, anon;
grant execute on function public.set_decklist(uuid, uuid, text, jsonb, jsonb, text) to authenticated;


create or replace function public.set_archive_decklist(p_season text, p_store text, p_round int, p_name text, p_raw text,
  p_main jsonb default '[]', p_side jsonb default '[]', p_deck text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare c jsonb;
begin
  if auth.uid() is null then raise exception 'Accedi per pubblicare una lista.'; end if;
  if not (private.can_edit_tappe(p_store) or exists (select 1 from public.player_claims pc join public.players p on p.id = pc.player_id
      where pc.user_id = auth.uid() and pc.status = 'approved'
        and (lower(p.name) = lower(p_name) or lower(p_name) = any (select lower(a) from unnest(p.aliases) a)))) then
    raise exception 'Puoi pubblicare solo le tue liste.'; end if;
  if coalesce(trim(p_raw), '') = '' then
    delete from public.archive_decklists where season_id = p_season and store_id = p_store and round = p_round and player_name = p_name; return;
  end if;
  if jsonb_typeof(p_main) <> 'array' or jsonb_typeof(p_side) <> 'array'
     or jsonb_array_length(p_main) > 80 or jsonb_array_length(p_side) > 30 then raise exception 'Lista non valida.'; end if;
  for c in select * from jsonb_array_elements(p_main || p_side) loop
    if coalesce((c->>'q')::int, 0) not between 1 and 99 or length(coalesce(c->>'n', '')) not between 1 and 200
       or coalesce(c->>'img', '') !~ '^https://cards\.scryfall\.io/' then raise exception 'Lista non valida.'; end if;
  end loop;
  insert into public.archive_decklists (season_id, store_id, round, player_name, raw, main, side, deck_name, updated_by, updated_at)
    values (p_season, p_store, p_round, p_name, trim(p_raw), p_main, p_side, case when coalesce(trim(p_deck), '') = '' then null else (select a.name from public.archetypes a where a.id = private.archetype_for(p_deck)) end, auth.uid(), now())
  on conflict (season_id, store_id, round, player_name) do update set raw = excluded.raw, main = excluded.main, side = excluded.side, deck_name = coalesce(excluded.deck_name, public.archive_decklists.deck_name),
    updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function public.set_archive_decklist(text, text, int, text, text, jsonb, jsonb, text) from public, anon;
grant execute on function public.set_archive_decklist(text, text, int, text, text, jsonb, jsonb, text) to authenticated;
