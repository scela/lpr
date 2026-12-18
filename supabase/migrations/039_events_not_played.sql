-- A tappa that did not start (not enough players): the store marks it from its panel.
-- It stays in the calendar as "non disputata", gets no results reminder and does not count anywhere.
-- Moving it to another date (recovery) clears the mark automatically.
alter table public.events add column if not exists not_played boolean not null default false;

create or replace function private.events_date_moved() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.played_on is distinct from old.played_on and new.not_played and old.not_played then
    new.not_played := false;
  end if;
  return new;
end $$;

drop trigger if exists events_date_moved on public.events;
create trigger events_date_moved before update on public.events
  for each row execute function private.events_date_moved();
