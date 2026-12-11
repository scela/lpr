-- 024: decklists. Any player can publish the list they played at a tappa; the store and the staff can
-- publish or fix any list of their tappe. Card data (type, mana value, image) comes from Scryfall at save
-- time, so the page never waits for Scryfall.
create table if not exists public.decklists (
  event_id   uuid not null references public.events(id) on delete cascade,
  player_id  uuid not null references public.players(id) on delete cascade,
  raw        text not null check (length(raw) <= 6000),
  main       jsonb not null default '[]',
  side       jsonb not null default '[]',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (event_id, player_id)
);
alter table public.decklists enable row level security;
drop policy if exists read_all on public.decklists;
create policy read_all on public.decklists for select using (true);
grant select on public.decklists to anon, authenticated;
-- Writes only through set_decklist.

-- Save (p_raw not empty) or remove (p_raw empty) a list.
-- Cards: [{q, n, t, v, img}] = quantity, name, type group, mana value, Scryfall image URL.
create or replace function public.set_decklist(p_event uuid, p_player uuid, p_raw text, p_main jsonb default '[]', p_side jsonb default '[]')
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
revoke all on function public.set_decklist(uuid, uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.set_decklist(uuid, uuid, text, jsonb, jsonb) to authenticated;

-- Merging two players also moves their lists.
create or replace function public.merge_players(p_from uuid, p_into uuid)
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare f players; n integer;
begin
  if not private.is_admin() then raise exception 'Solo lo staff può farlo'; end if;
  if p_from = p_into then raise exception 'Scegli due giocatori diversi'; end if;
  select * into f from players where id = p_from;
  if f is null or not exists (select 1 from players where id = p_into) then raise exception 'Giocatore non trovato'; end if;
  perform set_config('lpr.merging', '1', true);
  delete from results r where r.player_id = p_from and exists (select 1 from results x where x.event_id = r.event_id and x.player_id = p_into);
  update results set player_id = p_into where player_id = p_from;
  get diagnostics n = row_count;
  delete from decklists d where d.player_id = p_from and exists (select 1 from decklists x where x.event_id = d.event_id and x.player_id = p_into);
  update decklists set player_id = p_into where player_id = p_from;
  if exists (select 1 from player_claims where player_id = p_into and status = 'approved') then delete from player_claims where player_id = p_from;
  else update player_claims set player_id = p_into where player_id = p_from; end if;
  update players set aliases = (select array_agg(distinct x) from unnest(coalesce(aliases, '{}') || f.name || coalesce(f.aliases, '{}')) x),
    avatar_url = coalesce(avatar_url, f.avatar_url), hidden = hidden or f.hidden
    where id = p_into;
  delete from players where id = p_from;
  perform set_config('lpr.merging', '', true);
  return n;
end $function$;
