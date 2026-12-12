-- Activity log (his request 12/12): who did what on the site, readable ONLY by the owner (admin.html › Registro).
-- Filled by triggers; a logging error never blocks the real change (every insert is wrapped in an exception block).
-- Actions of the service role (Sheets sync, emails, backups) have no user and are not logged.
-- Rows older than 12 months are deleted when the owner opens the log.

create table if not exists public.activity_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  actor_name text,
  action text not null,
  target text,
  details jsonb not null default '{}'
);
create index if not exists activity_log_at on public.activity_log (at desc);
alter table public.activity_log enable row level security;  -- no policies: only owner_activity() reads it
revoke all on public.activity_log from anon, authenticated;

-- Display name of an account: linked player, else its store, else its email.
create or replace function private.actor_name(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select p.name from player_claims c join players p on p.id = c.player_id where c.user_id = u and c.status = 'approved' limit 1),
    (select s.name from store_members m join stores s on s.id = m.store_id where m.user_id = u limit 1),
    (select email::text from auth.users where id = u));
$$;

-- "Covo Del Nerd · Tappa 3"
create or replace function private.event_label(eid uuid) returns text
language sql stable security definer set search_path = public as $$
  select s.name || ' · Tappa ' || e.round from events e join stores s on s.id = e.store_id where e.id = eid;
$$;

create or replace function private.log_add(u uuid, a text, tgt text, d jsonb default '{}', dedupe boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- one line per batch (e.g. 20 results of a tappa saved together)
  if dedupe and exists (select 1 from activity_log where actor is not distinct from u and action = a
      and target is not distinct from tgt and at > now() - interval '15 minutes') then return; end if;
  insert into activity_log (actor, actor_name, action, target, details)
  values (u, private.actor_name(u), a, tgt, coalesce(d, '{}'));
end $$;

-- One trigger function for every public table. Fields are read with to_jsonb (never NEW.<field>
-- directly: the same function is compiled for different tables, see migration 027).
create or replace function private.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  t text := tg_table_name;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  r jsonb := coalesce(n, o);
  ev uuid;
  pname text;
begin
  if u is null then return null; end if;
  if coalesce(current_setting('lpr.merging', true), '') = '1' and t in ('results', 'decklists', 'rsvps', 'player_claims') then return null; end if;
  begin
    if t = 'players' then
      pname := r->>'name';
      if tg_op = 'INSERT' then perform private.log_add(u, 'ha creato il nome in classifica', pname, jsonb_build_object('player', pname));
      elsif tg_op = 'DELETE' then perform private.log_add(u, case when coalesce(current_setting('lpr.merging', true), '') = '1'
        then 'ha unito il doppione' else 'ha eliminato il nome in classifica' end, pname);
      else
        if n->'avatar_url' is distinct from o->'avatar_url' then
          perform private.log_add(u, case when n->>'avatar_url' is null then 'ha tolto la foto profilo' else 'ha cambiato la foto profilo' end, pname,
            jsonb_build_object('player', pname, 'img', n->>'avatar_url'));
        end if;
        if n->'fav_cards' is distinct from o->'fav_cards' then
          perform private.log_add(u, 'ha scelto le carte preferite', pname, jsonb_build_object('player', pname,
            'cards', (select string_agg(c->>'name', ', ') from jsonb_array_elements(coalesce(n->'fav_cards', '[]')) c)));
        end if;
        if n->'socials' is distinct from o->'socials' then perform private.log_add(u, 'ha aggiornato i social', pname, jsonb_build_object('player', pname)); end if;
        if n->'hidden' is distinct from o->'hidden' then
          perform private.log_add(u, case when (n->>'hidden')::boolean then 'si è nascosto nelle classifiche' else 'è tornato visibile nelle classifiche' end, pname, jsonb_build_object('player', pname));
        end if;
        if n->'name' is distinct from o->'name' then
          perform private.log_add(u, 'ha rinominato ' || (o->>'name') || ' in', pname, jsonb_build_object('player', pname));
        end if;
      end if;

    elsif t = 'player_claims' then
      pname := (select name from players where id::text = r->>'player_id');
      if tg_op = 'INSERT' then perform private.log_add(u, 'ha collegato l''account al nome', pname, jsonb_build_object('player', pname));
      elsif tg_op = 'DELETE' then perform private.log_add(u, 'ha scollegato l''account dal nome', pname, jsonb_build_object('player', pname));
      elsif n->'player_id' is distinct from o->'player_id' or n->'status' is distinct from o->'status' then
        perform private.log_add(u, 'ha cambiato il nome collegato all''account', pname, jsonb_build_object('player', pname));
      end if;

    elsif t = 'rsvps' then
      ev := (r->>'event_id')::uuid;
      pname := (select name from players where id::text = r->>'player_id');
      perform private.log_add(u, case tg_op when 'INSERT' then 'si è prenotato' when 'DELETE' then 'ha cancellato la prenotazione' else 'ha cambiato la prenotazione' end
        || case when tg_op <> 'DELETE' and coalesce((n->>'guests')::int, 0) > 0 then ' (+' || (n->>'guests') || ' amici)' else '' end,
        private.event_label(ev), jsonb_build_object('event', ev, 'player', pname));

    elsif t = 'decklists' then
      ev := (r->>'event_id')::uuid;
      pname := (select name from players where id::text = r->>'player_id');
      perform private.log_add(u, case tg_op when 'INSERT' then 'ha pubblicato la lista' when 'DELETE' then 'ha tolto la lista' else 'ha modificato la lista' end
        || coalesce(' di ' || pname, ''), private.event_label(ev), jsonb_build_object('event', ev, 'player', pname));

    elsif t = 'archive_decklists' then
      perform private.log_add(u, case tg_op when 'INSERT' then 'ha pubblicato la lista' when 'DELETE' then 'ha tolto la lista' else 'ha modificato la lista' end
        || ' di ' || (r->>'player_name'),
        coalesce((select name from stores where id = r->>'store_id'), r->>'store_id') || ' · Tappa ' || (r->>'round') || ' · ' || (r->>'season_id'),
        jsonb_build_object('player', r->>'player_name', 'season', r->>'season_id', 'store', r->>'store_id', 'round', r->'round'));

    elsif t = 'results' then
      ev := (r->>'event_id')::uuid;
      perform private.log_add(u, 'ha salvato i risultati', private.event_label(ev), jsonb_build_object('event', ev), true);

    elsif t = 'events' then
      if tg_op = 'INSERT' then perform private.log_add(u, 'ha aggiunto la tappa', private.event_label((r->>'id')::uuid), jsonb_build_object('event', r->>'id', 'date', r->>'played_on'));
      elsif tg_op = 'DELETE' then perform private.log_add(u, 'ha eliminato la tappa',
        coalesce((select name from stores where id = r->>'store_id'), r->>'store_id') || ' · Tappa ' || (r->>'round'));
      elsif n->'played_on' is distinct from o->'played_on' then
        perform private.log_add(u, 'ha spostato la tappa al ' || to_char((n->>'played_on')::date, 'DD/MM/YYYY'), private.event_label((r->>'id')::uuid), jsonb_build_object('event', r->>'id'));
      elsif (n - 'submitted_at' - 'sheets_hash') is distinct from (o - 'submitted_at' - 'sheets_hash') then
        perform private.log_add(u, 'ha modificato la tappa', private.event_label((r->>'id')::uuid), jsonb_build_object('event', r->>'id'), true);
      end if;

    elsif t = 'posts' then
      perform private.log_add(u, case tg_op when 'INSERT' then 'ha pubblicato l''annuncio' when 'DELETE' then 'ha eliminato l''annuncio' else 'ha modificato l''annuncio' end,
        coalesce(nullif(r->>'title', ''), 'senza titolo'), jsonb_build_object('store', r->>'store_id'), tg_op = 'UPDATE');

    elsif t = 'stores' then
      if tg_op = 'INSERT' then perform private.log_add(u, 'ha creato il negozio', r->>'name', jsonb_build_object('store', r->>'id'));
      elsif tg_op = 'DELETE' then perform private.log_add(u, 'ha eliminato il negozio', r->>'name');
      else
        if n->'logo_url' is distinct from o->'logo_url' then perform private.log_add(u, 'ha cambiato il logo', r->>'name', jsonb_build_object('store', r->>'id', 'img', n->>'logo_url')); end if;
        if n->'cover_url' is distinct from o->'cover_url' then perform private.log_add(u, 'ha cambiato la copertina', r->>'name', jsonb_build_object('store', r->>'id', 'img', n->>'cover_url')); end if;
        if (n - 'logo_url' - 'cover_url') is distinct from (o - 'logo_url' - 'cover_url') then
          perform private.log_add(u, 'ha aggiornato le informazioni del negozio', r->>'name', jsonb_build_object('store', r->>'id'), true);
        end if;
      end if;

    elsif t = 'store_members' then
      perform private.log_add(u, case when tg_op = 'DELETE' then 'ha scollegato dal negozio l''account di ' else 'ha collegato al negozio l''account di ' end
        || coalesce((select email::text from auth.users where id = (r->>'user_id')::uuid), '?'),
        (select name from stores where id = r->>'store_id'), jsonb_build_object('store', r->>'store_id'));

    elsif t = 'admins' then
      perform private.log_add(u, case when tg_op = 'DELETE' then 'ha tolto il ruolo staff a ' else 'ha dato il ruolo ' || (r->>'role') || ' a ' end
        || coalesce(private.actor_name((r->>'user_id')::uuid), '?'), null);

    elsif t = 'seasons' then
      if tg_op = 'UPDATE' and n->'closed_at' is distinct from o->'closed_at' then
        perform private.log_add(u, case when n->>'closed_at' is null then 'ha riaperto la stagione' else 'ha chiuso la stagione' end, r->>'name');
      else
        perform private.log_add(u, case tg_op when 'INSERT' then 'ha creato la stagione' when 'DELETE' then 'ha eliminato la stagione' else 'ha modificato la stagione' end, r->>'name', '{}', true);
      end if;

    elsif t = 'archetypes' then
      perform private.log_add(u, case tg_op when 'INSERT' then 'ha creato l''archetipo' when 'DELETE' then 'ha eliminato l''archetipo' else 'ha modificato l''archetipo' end, r->>'name', '{}', true);

    elsif t = 'site_content' then
      perform private.log_add(u, 'ha modificato il contenuto', case r->>'key' when 'staff' then 'pagina Staff' when 'hall-of-fame' then 'Albo d''oro' else r->>'key' end, '{}', true);

    elsif t = 'reports' then
      if tg_op = 'INSERT' then perform private.log_add(u, 'ha segnalato un errore', left(r->>'message', 120), jsonb_build_object('page', r->>'page'));
      elsif tg_op = 'UPDATE' and n->'status' is distinct from o->'status' then perform private.log_add(u, 'ha gestito una segnalazione', left(r->>'message', 120));
      end if;

    elsif t = 'access_requests' then
      if tg_op = 'INSERT' then perform private.log_add(u, 'ha chiesto l''accesso come ' || coalesce(r->>'kind', '?'),
        coalesce((select name from stores where id = r->>'store_id'), r->>'new_store_name'));
      end if;
    end if;
  exception when others then null;  -- never block the real change
  end;
  return null;
end $$;

do $$
declare tb text;
begin
  foreach tb in array array['players','player_claims','rsvps','decklists','archive_decklists','results','events','posts','stores',
                            'store_members','admins','seasons','archetypes','site_content','reports','access_requests'] loop
    execute format('drop trigger if exists log_activity on public.%I', tb);
    execute format('create trigger log_activity after insert or update or delete on public.%I for each row execute function private.log_activity()', tb);
  end loop;
end $$;

-- Accounts: sign-up, email confirmed, sign-in, account deleted.
create or replace function private.log_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    if tg_op = 'INSERT' then
      insert into activity_log (actor, actor_name, action, target) values (new.id, coalesce(new.raw_user_meta_data->>'name', new.email), 'si è registrato', new.email);
    elsif tg_op = 'DELETE' then
      insert into activity_log (actor, actor_name, action, target) values (old.id, old.email, 'ha eliminato l''account', old.email);
    else
      if new.email_confirmed_at is distinct from old.email_confirmed_at and new.email_confirmed_at is not null then
        insert into activity_log (actor, actor_name, action) values (new.id, private.actor_name(new.id), 'ha confermato l''email');
      end if;
      if new.last_sign_in_at is distinct from old.last_sign_in_at and new.last_sign_in_at is not null then
        insert into activity_log (actor, actor_name, action) values (new.id, private.actor_name(new.id), 'ha fatto l''accesso');
      end if;
    end if;
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists log_account on auth.users;
create trigger log_account after insert or update or delete on auth.users for each row execute function private.log_account();

-- Owner only: the latest entries (paged with p_before), and cleanup of entries older than 12 months.
create or replace function public.owner_activity(p_before timestamptz default null, p_limit int default 200)
returns setof public.activity_log
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_owner() then raise exception 'solo il proprietario del sito'; end if;
  delete from activity_log where at < now() - interval '12 months';
  return query select * from activity_log where p_before is null or at < p_before order by at desc limit least(coalesce(p_limit, 200), 500);
end $$;
revoke all on function public.owner_activity(timestamptz, int) from anon, public;
grant execute on function public.owner_activity(timestamptz, int) to authenticated;
