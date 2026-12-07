-- LPR gestionale v1 — Supabase (Postgres) schema.
-- Public data is readable by anyone (the site is public); writes are limited by
-- row level security: a store account can only touch its own store's rows,
-- LPR staff (admins) can touch everything. League points are never typed in:
-- they are computed from swiss points + participation + top (Regolamento).

create table seasons (
  id text primary key,                 -- e.g. '2027-spring'
  name text not null,                  -- e.g. 'Spring 2027'
  starts_on date not null, ends_on date not null, final_on date,
  invites jsonb not null default '{}'  -- { "stores": {"covo-del-nerd": 5, ...}, "viaggiatore": 3, "campione": "<player id>" }
);

create table stores (
  id text primary key,                 -- slug, e.g. 'covo-del-nerd'
  name text not null,
  address text, area text, tappa_weekday smallint, tappa_time time,
  links jsonb not null default '{}',
  active boolean not null default true
);

-- Who can act for which store. One Supabase auth user per store is enough.
create table store_members (
  user_id uuid references auth.users on delete cascade,
  store_id text references stores on delete cascade,
  primary key (user_id, store_id)
);
create table admins (user_id uuid primary key references auth.users on delete cascade);

create table players (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  aliases text[] not null default '{}', -- old spellings, used by the Sheets import
  hidden boolean not null default false, -- GDPR opt-out: shown as "Giocatore anonimo"
  created_at timestamptz not null default now()
);

create table archetypes (
  id text primary key,                 -- slug
  name text not null unique,
  aliases text[] not null default '{}'
);

create table events (                  -- a league tappa
  id uuid primary key default gen_random_uuid(),
  season_id text not null references seasons,
  store_id text not null references stores,
  round smallint not null check (round between 1 and 8),
  played_on date not null,
  rounds smallint check (rounds between 1 and 10), -- swiss rounds played
  top_size smallint check (top_size in (0, 2, 4, 8)),
  submitted_at timestamptz,            -- set when the store confirms the results
  unique (season_id, store_id, round)
);

create table results (
  event_id uuid references events on delete cascade,
  player_id uuid references players,
  swiss_points smallint not null check (swiss_points >= 0),
  made_top boolean not null default false,
  standing smallint,                   -- final position in the tappa (1 = winner)
  archetype_id text references archetypes,
  decklist text,                       -- guaranteed only for the winner
  primary key (event_id, player_id)
);

-- League points per Regolamento: 2 participation + swiss points + 1 if in Top.
create view results_scored with (security_invoker = true) as
  select r.*, e.season_id, e.store_id, e.round, e.played_on, e.rounds,
         2 + r.swiss_points + (case when r.made_top then 1 else 0 end) as league_points
  from results r join events e on e.id = r.event_id;

create table posts (                   -- events/announcements for the Bacheca
  id uuid primary key default gen_random_uuid(),
  store_id text references stores,    -- null = posted by LPR staff
  kind text not null check (kind in ('evento', 'avviso', 'live', 'articolo')),
  title text not null, body text, url text,
  starts_at timestamptz, ends_at timestamptz,
  featured boolean not null default false,  -- only admins should set it (see policy)
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- helpers (private schema: not exposed by the REST API) ----------
create schema if not exists private;
grant usage on schema private to anon, authenticated;
create function private.is_admin() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from admins where user_id = auth.uid()) $$;
create function private.can_edit_store(s text) returns boolean language sql stable security definer set search_path = public, private as
  $$ select is_admin() or exists (select 1 from store_members where user_id = auth.uid() and store_id = s) $$;

-- ---------- row level security ----------
alter table seasons enable row level security;
alter table stores enable row level security;
alter table store_members enable row level security;
alter table admins enable row level security;
alter table players enable row level security;
alter table archetypes enable row level security;
alter table events enable row level security;
alter table results enable row level security;
alter table posts enable row level security;

-- Everyone can read league data.
create policy read_all on seasons for select using (true);
create policy read_all on stores for select using (true);
create policy read_all on players for select using (true);
create policy read_all on archetypes for select using (true);
create policy read_all on events for select using (true);
create policy read_all on results for select using (true);
create policy read_published on posts for select using (published or private.can_edit_store(store_id) or private.is_admin());
create policy read_own on store_members for select using (user_id = auth.uid() or private.is_admin());
create policy read_own on admins for select using (user_id = auth.uid());

-- Admins manage reference data.
create policy admin_all on seasons for all using (private.is_admin()) with check (private.is_admin());
create policy admin_all on stores for all using (private.is_admin()) with check (private.is_admin());
create policy admin_all on store_members for all using (private.is_admin()) with check (private.is_admin());
create policy admin_all on archetypes for all using (private.is_admin()) with check (private.is_admin());

-- Stores can add new players (picked from autocomplete first); only admins rename/merge.
create policy store_insert on players for insert with check (auth.uid() is not null);
create policy admin_update on players for update using (private.is_admin());

-- Stores manage their own tappe and results.
create policy store_events on events for all using (private.can_edit_store(store_id)) with check (private.can_edit_store(store_id));
create policy store_results on results for all
  using (private.can_edit_store((select store_id from events where id = event_id)))
  with check (private.can_edit_store((select store_id from events where id = event_id)));

-- Stores post for themselves; "featured" is reserved to admins.
create policy store_posts on posts for all
  using (private.can_edit_store(store_id) or (store_id is null and private.is_admin()))
  with check ((private.can_edit_store(store_id) or (store_id is null and private.is_admin())) and (not featured or private.is_admin()));
