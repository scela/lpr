-- 025: decklists for tappe of the archive seasons (static files, not in the database): keyed by season, store,
-- round and the player's name as shown in the archive.
create table if not exists public.archive_decklists (
  season_id   text not null,
  store_id    text not null,
  round       smallint not null check (round between 1 and 12),
  player_name text not null,
  raw         text not null check (length(raw) <= 6000),
  main        jsonb not null default '[]',
  side        jsonb not null default '[]',
  updated_by  uuid references auth.users(id) on delete set null,
  updated_at  timestamptz not null default now(),
  primary key (season_id, store_id, round, player_name)
);
alter table public.archive_decklists enable row level security;
drop policy if exists read_all on public.archive_decklists;
create policy read_all on public.archive_decklists for select using (true);
grant select on public.archive_decklists to anon, authenticated;

create or replace function public.set_archive_decklist(p_season text, p_store text, p_round int, p_name text, p_raw text,
  p_main jsonb default '[]', p_side jsonb default '[]')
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
  insert into public.archive_decklists (season_id, store_id, round, player_name, raw, main, side, updated_by, updated_at)
    values (p_season, p_store, p_round, p_name, trim(p_raw), p_main, p_side, auth.uid(), now())
  on conflict (season_id, store_id, round, player_name) do update set raw = excluded.raw, main = excluded.main, side = excluded.side,
    updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function public.set_archive_decklist(text, text, int, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.set_archive_decklist(text, text, int, text, text, jsonb, jsonb) to authenticated;
