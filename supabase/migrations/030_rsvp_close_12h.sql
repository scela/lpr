-- 030: site bookings close 12 hours before the tappa starts (store tappa_time, else 23:59, Europe/Rome).
-- After that: no new booking and no extra friends; cancelling or removing friends still works.
create or replace function public.rsvp_set(p_season text, p_store text, p_round int, p_guests int default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event uuid; v_day date; v_player uuid; v_time time; v_old int; v_new int;
begin
  if auth.uid() is null then raise exception 'Accedi per prenotarti.'; end if;
  select e.id, e.played_on, s.tappa_time into v_event, v_day, v_time
    from public.events e left join public.stores s on s.id = e.store_id
    where e.season_id = p_season and e.store_id = p_store and e.round = p_round;
  if v_event is null then raise exception 'Tappa non trovata.'; end if;
  if v_day is null or v_day < (now() at time zone 'Europe/Rome')::date then raise exception 'Questa tappa è già stata giocata.'; end if;
  if exists (select 1 from public.results where event_id = v_event) then raise exception 'Questa tappa è già stata giocata.'; end if;
  select player_id into v_player from public.player_claims
    where user_id = auth.uid() and status = 'approved' limit 1;
  if v_player is null then raise exception 'Collega prima il tuo nome giocatore nelle Impostazioni.'; end if;
  v_new := least(greatest(coalesce(p_guests, 0), 0), 5);
  select guests into v_old from public.rsvps where event_id = v_event and user_id = auth.uid();
  if now() >= ((v_day + coalesce(v_time, time '23:59')) at time zone 'Europe/Rome') - interval '12 hours'
     and (v_old is null or v_new > v_old) then
    raise exception 'Le prenotazioni sul sito si chiudono 12 ore prima della tappa: per giocare contatta direttamente il negozio.';
  end if;
  insert into public.rsvps (event_id, user_id, player_id, guests)
    values (v_event, auth.uid(), v_player, v_new)
  on conflict (event_id, user_id) do update set guests = excluded.guests, player_id = excluded.player_id;
end $$;
