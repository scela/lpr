-- Staff tools: seasons editable by all staff; staff list + Hall of Fame editable from the site;
-- archetype merge (staff) and player merge/rename (owner only).
alter policy admin_all on seasons using (private.is_admin()) with check (private.is_admin());

create table if not exists site_content (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table site_content enable row level security;
create policy read_all on site_content for select using (true);
-- Hall of Fame: all staff. Everything else (staff list): owner only.
create policy staff_write on site_content for insert with check (private.is_owner() or (key = 'hall-of-fame' and private.is_admin()));
create policy staff_update on site_content for update using (private.is_owner() or (key = 'hall-of-fame' and private.is_admin()))
  with check (private.is_owner() or (key = 'hall-of-fame' and private.is_admin()));
grant select on site_content to anon, authenticated;
grant insert, update on site_content to authenticated;

create or replace function public.merge_archetypes(p_from text, p_into text) returns integer
language plpgsql security definer set search_path = public
as $$
declare a archetypes; n integer;
begin
  if not private.is_admin() then raise exception 'Solo lo staff può farlo'; end if;
  if p_from = p_into then raise exception 'Scegli due archetipi diversi'; end if;
  select * into a from archetypes where id = p_from;
  if a is null or not exists (select 1 from archetypes where id = p_into) then raise exception 'Archetipo non trovato'; end if;
  update results set archetype_id = p_into where archetype_id = p_from;
  get diagnostics n = row_count;
  update archetypes set aliases = (select array_agg(distinct x) from unnest(coalesce(aliases, '{}') || a.name || coalesce(a.aliases, '{}')) x)
    where id = p_into;
  delete from archetypes where id = p_from;
  return n;
end $$;
revoke execute on function public.merge_archetypes(text, text) from anon, public;
grant execute on function public.merge_archetypes(text, text) to authenticated;

create or replace function public.merge_players(p_from uuid, p_into uuid) returns integer
language plpgsql security definer set search_path = public
as $$
declare f players; n integer;
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può farlo'; end if;
  if p_from = p_into then raise exception 'Scegli due giocatori diversi'; end if;
  select * into f from players where id = p_from;
  if f is null or not exists (select 1 from players where id = p_into) then raise exception 'Giocatore non trovato'; end if;
  -- Same tappa under both names: keep the row of the player we keep.
  delete from results r where r.player_id = p_from and exists (select 1 from results x where x.event_id = r.event_id and x.player_id = p_into);
  update results set player_id = p_into where player_id = p_from;
  get diagnostics n = row_count;
  -- The account link moves only if the kept player has none.
  if exists (select 1 from player_claims where player_id = p_into and status = 'approved') then delete from player_claims where player_id = p_from;
  else update player_claims set player_id = p_into where player_id = p_from; end if;
  update players set aliases = (select array_agg(distinct x) from unnest(coalesce(aliases, '{}') || f.name || coalesce(f.aliases, '{}')) x),
    avatar_url = coalesce(avatar_url, f.avatar_url), hidden = hidden or f.hidden
    where id = p_into;
  delete from players where id = p_from;
  return n;
end $$;
revoke execute on function public.merge_players(uuid, uuid) from anon, public;
grant execute on function public.merge_players(uuid, uuid) to authenticated;

create or replace function public.rename_player(p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = public
as $$
declare old text; nm text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può farlo'; end if;
  if length(nm) < 3 then raise exception 'Nome troppo corto'; end if;
  if exists (select 1 from players where lower(name) = lower(nm) and id <> p_id) then raise exception 'Esiste già un giocatore con questo nome: usa Unisci'; end if;
  select name into old from players where id = p_id;
  update players set name = nm,
    aliases = (select array_agg(distinct x) from unnest(coalesce(aliases, '{}') || old) x where lower(x) <> lower(nm))
    where id = p_id;
end $$;
revoke execute on function public.rename_player(uuid, text) from anon, public;
grant execute on function public.rename_player(uuid, text) to authenticated;
