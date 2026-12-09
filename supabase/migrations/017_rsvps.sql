-- 017: bookings ("Ci sarò") for upcoming tappe. Not binding: a first idea of who comes.
create table if not exists public.rsvps (
  event_id   uuid not null references public.events(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  player_id  uuid references public.players(id) on delete set null,
  guests     smallint not null default 0 check (guests between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.rsvps enable row level security;
-- No policies: the table is reached only through the functions below.

-- Book (or change the number of friends) for a tappa that has not been played yet.
create or replace function public.rsvp_set(p_season text, p_store text, p_round int, p_guests int default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_day date; v_player uuid;
begin
  if auth.uid() is null then raise exception 'Accedi per prenotarti.'; end if;
  select id, played_on into v_event, v_day from public.events
    where season_id = p_season and store_id = p_store and round = p_round;
  if v_event is null then raise exception 'Tappa non trovata.'; end if;
  if v_day is null or v_day < (now() at time zone 'Europe/Rome')::date then raise exception 'Questa tappa è già stata giocata.'; end if;
  if exists (select 1 from public.results where event_id = v_event) then raise exception 'Questa tappa è già stata giocata.'; end if;
  select player_id into v_player from public.player_claims
    where user_id = auth.uid() and status = 'approved' limit 1;
  if v_player is null then raise exception 'Collega prima il tuo nome giocatore nelle Impostazioni.'; end if;
  insert into public.rsvps (event_id, user_id, player_id, guests)
    values (v_event, auth.uid(), v_player, least(greatest(coalesce(p_guests, 0), 0), 5))
  on conflict (event_id, user_id) do update set guests = excluded.guests, player_id = excluded.player_id;
end $$;

create or replace function public.rsvp_cancel(p_season text, p_store text, p_round int)
returns void language sql security definer set search_path = '' as $$
  delete from public.rsvps r using public.events e
  where r.event_id = e.id and r.user_id = auth.uid()
    and e.season_id = p_season and e.store_id = p_store and e.round = p_round;
$$;

-- Who is coming to the upcoming tappe of a season (optionally of one store).
-- Public: name (null for anonymous players), friends, and whether the row is the caller's own.
create or replace function public.rsvp_list(p_season text, p_store text default null)
returns table (store_id text, round int, played_on date, name text, guests int, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.store_id, e.round, e.played_on,
         case when p.hidden then null else p.name end,
         r.guests::int, r.user_id = auth.uid(), r.created_at
  from public.rsvps r
  join public.events e on e.id = r.event_id
  left join public.players p on p.id = r.player_id
  where e.season_id = p_season and (p_store is null or e.store_id = p_store)
    and e.played_on >= (now() at time zone 'Europe/Rome')::date - 1
  order by r.created_at;
$$;

revoke all on function public.rsvp_set(text, text, int, int), public.rsvp_cancel(text, text, int), public.rsvp_list(text, text) from public;
grant execute on function public.rsvp_set(text, text, int, int), public.rsvp_cancel(text, text, int) to authenticated;
grant execute on function public.rsvp_list(text, text) to anon, authenticated;
