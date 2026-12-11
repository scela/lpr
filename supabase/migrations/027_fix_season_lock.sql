-- Fix for 021: the season lock read new.season_id inside an expression that is also compiled
-- for results rows (which have no season_id), so every insert into results failed with
-- 'record "new" has no field "season_id"' (Sheets sync and results entry on the site).
-- Fields are now read through to_jsonb, which works for both tables.
create or replace function private.season_lock() returns trigger
language plpgsql security definer set search_path = public as $$
declare sid text; nsid text; r jsonb;
begin
  if coalesce(current_setting('lpr.merging', true), '') = '1' then return coalesce(new, old); end if;
  -- Merges of players or archetypes only change these columns: always allowed.
  if tg_table_name = 'results' and tg_op = 'UPDATE'
     and (to_jsonb(new) - 'player_id' - 'archetype_id') = (to_jsonb(old) - 'player_id' - 'archetype_id') then return new; end if;
  r := to_jsonb(coalesce(new, old));
  if tg_table_name = 'results' then
    select e.season_id into sid from events e where e.id = (r->>'event_id')::uuid;
  else
    sid := coalesce(to_jsonb(old)->>'season_id', to_jsonb(new)->>'season_id');
    if tg_op = 'UPDATE' then nsid := to_jsonb(new)->>'season_id'; end if;
  end if;
  if exists (select 1 from seasons where id in (sid, nsid) and closed_at is not null) then
    raise exception 'La stagione è chiusa: riaprila dal pannello per modificarla';
  end if;
  return coalesce(new, old);
end $$;
