-- "Chiudi la stagione" (admin panel, owner only).
-- A closed season is frozen: its tappe and results can no longer be changed (name merges and
-- archetype merges still pass), its final invites are stored in seasons.final, and the site
-- (scripts/fetch-data.mjs) turns it into a static archive file and moves on to the next season
-- when that one starts. reopen_season undoes it (for corrections).
alter table seasons add column if not exists closed_at timestamptz;
alter table seasons add column if not exists final jsonb;

create or replace function private.season_lock() returns trigger
language plpgsql security definer set search_path = public as $$
declare sid text;
begin
  if coalesce(current_setting('lpr.merging', true), '') = '1' then return coalesce(new, old); end if;
  -- Merges of players or archetypes only change these columns: always allowed.
  if tg_table_name = 'results' and tg_op = 'UPDATE'
     and (to_jsonb(new) - 'player_id' - 'archetype_id') = (to_jsonb(old) - 'player_id' - 'archetype_id') then return new; end if;
  if tg_table_name = 'results' then
    select e.season_id into sid from events e where e.id = coalesce(new.event_id, old.event_id);
  else
    sid := coalesce(old.season_id, new.season_id);
  end if;
  if exists (select 1 from seasons where id = sid and closed_at is not null)
     or (tg_table_name = 'events' and tg_op = 'UPDATE' and exists (select 1 from seasons where id = new.season_id and closed_at is not null)) then
    raise exception 'La stagione è chiusa: riaprila dal pannello per modificarla';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists season_lock on results;
create trigger season_lock before insert or update or delete on results for each row execute function private.season_lock();
drop trigger if exists season_lock on events;
create trigger season_lock before insert or update or delete on events for each row execute function private.season_lock();

create or replace function public.close_season(p_season text, p_final jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può chiudere una stagione'; end if;
  update seasons set closed_at = now(), final = p_final where id = p_season and closed_at is null;
  if not found then raise exception 'Stagione non trovata o già chiusa'; end if;
end $$;

create or replace function public.reopen_season(p_season text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può riaprire una stagione'; end if;
  update seasons set closed_at = null, final = null where id = p_season;
end $$;

revoke all on function public.close_season(text, jsonb), public.reopen_season(text) from public, anon;
grant execute on function public.close_season(text, jsonb), public.reopen_season(text) to authenticated;
