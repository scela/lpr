-- 1) League announcements (posts without a store): all staff can publish them. Featured stays owner-only.
alter policy store_posts on posts
  using (private.can_edit_store(store_id) or (store_id is null and private.is_admin()))
  with check ((private.can_edit_store(store_id) or (store_id is null and private.is_admin())) and ((not featured) or private.is_owner()));
alter policy read_published on posts
  using (published or private.can_edit_store(store_id) or private.is_owner() or (store_id is null and private.is_admin()));

-- 2) Error reports from players about a tappa. Seen and handled by staff and by the store concerned.
-- season_id holds the season as the public pages know it (its name, e.g. "Winter 2027").
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  season_id text,
  store_id text references stores(id) on delete cascade,
  round smallint,
  message text not null check (length(message) between 5 and 1000),
  page text,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'done', 'rejected')),
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
alter table reports enable row level security;
create policy report_insert on reports for insert to authenticated with check (user_id = auth.uid() and status = 'open');
create policy report_read on reports for select using (user_id = auth.uid() or private.is_admin() or private.can_edit_store(store_id));
create policy report_update on reports for update using (private.is_admin() or private.can_edit_store(store_id))
  with check (private.is_admin() or private.can_edit_store(store_id));
grant select, insert, update on reports to authenticated;

-- Reports with who sent them (email + player name), for staff and for the store concerned.
create or replace function public.list_reports(p_status text default 'open')
returns table (id uuid, season_id text, store_id text, round smallint, message text, page text, status text,
               created_at timestamptz, reporter_email text, reporter_player text)
language sql stable security definer set search_path = public
as $$
  select r.id, r.season_id, r.store_id, r.round, r.message, r.page, r.status, r.created_at,
         u.email::text, p.name
  from reports r
  left join auth.users u on u.id = r.user_id
  left join player_claims c on c.user_id = r.user_id and c.status = 'approved'
  left join players p on p.id = c.player_id
  where (p_status is null or r.status = p_status)
    and (private.is_admin() or private.can_edit_store(r.store_id))
  order by r.created_at desc
  limit 200
$$;
revoke execute on function public.list_reports(text) from anon, public;
grant execute on function public.list_reports(text) to authenticated;
