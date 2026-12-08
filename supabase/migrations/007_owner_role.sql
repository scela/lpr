-- Two levels of league staff: "owner" (Francesco: everything) and "staff" (only tappe: dates and results).
alter table admins add column if not exists role text not null default 'staff' check (role in ('owner', 'staff'));
-- When this ran there was exactly one admin, the site owner.
update admins set role = 'owner' where (select count(*) from admins) = 1;

create or replace function private.is_owner() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from admins where user_id = auth.uid() and role = 'owner') $$;

-- Tappe (events + results): the store itself, any staff member, the owner.
create or replace function private.can_edit_tappe(s text) returns boolean language sql stable security definer set search_path = public, private
as $$ select is_admin() or exists (select 1 from store_members where user_id = auth.uid() and store_id = s) $$;

-- Store data (info, logo, cover, posts): only the store itself and the owner.
create or replace function private.can_edit_store(s text) returns boolean language sql stable security definer set search_path = public, private
as $$ select is_owner() or exists (select 1 from store_members where user_id = auth.uid() and store_id = s) $$;

grant execute on function private.is_owner(), private.can_edit_tappe(text) to authenticated, anon;

alter policy store_events on events using (private.can_edit_tappe(store_id)) with check (private.can_edit_tappe(store_id));
alter policy store_results on results
  using (private.can_edit_tappe((select e.store_id from events e where e.id = results.event_id)))
  with check (private.can_edit_tappe((select e.store_id from events e where e.id = results.event_id)));

-- Owner only: stores, accounts, player links, player edits, seasons, archetypes, league posts.
alter policy admin_all on stores using (private.is_owner()) with check (private.is_owner());
alter policy admin_all on store_members using (private.is_owner()) with check (private.is_owner());
alter policy read_own on store_members using (user_id = auth.uid() or private.is_owner());
alter policy admin_all on seasons using (private.is_owner()) with check (private.is_owner());
alter policy admin_all on archetypes using (private.is_owner()) with check (private.is_owner());
alter policy admin_update on players using (private.is_owner());
alter policy admin_update on player_claims using (private.is_owner()) with check (private.is_owner());
alter policy admin_delete on player_claims using (private.is_owner());
alter policy own_read on player_claims using (user_id = auth.uid() or private.is_owner());
alter policy read_published on posts using (published or private.can_edit_store(store_id) or private.is_owner());
alter policy store_posts on posts
  using (private.can_edit_store(store_id) or (store_id is null and private.is_owner()))
  with check ((private.can_edit_store(store_id) or (store_id is null and private.is_owner())) and (not featured or private.is_owner()));

create or replace function private.can_upload_avatar(path text) returns boolean language sql stable security definer set search_path = public
as $$
  select case (storage.foldername(path))[1]
    when 'players' then private.is_owner() or exists (
      select 1 from player_claims c where c.user_id = auth.uid() and c.status = 'approved' and c.player_id::text = (storage.foldername(path))[2])
    when 'stores' then private.can_edit_store((storage.foldername(path))[2])
    else false end
$$;

create or replace function public.staff_approve_claim(p_user uuid) returns void language plpgsql security definer set search_path = public
as $$
declare c player_claims; pid uuid; nm text;
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può farlo'; end if;
  select * into c from player_claims where user_id = p_user;
  if c is null then raise exception 'Richiesta non trovata'; end if;
  pid := c.player_id;
  if pid is null then
    nm := regexp_replace(trim(c.requested_name), '\s+', ' ', 'g');
    select id into pid from players where lower(name) = lower(nm) or lower(nm) = any (select lower(a) from unnest(aliases) a) limit 1;
    if pid is null then insert into players (name) values (nm) returning id into pid; end if;
  end if;
  update player_claims set player_id = pid, status = 'approved', decided_at = now() where user_id = p_user;
end $$;

-- New staff accounts always get role 'staff': the owner role cannot be handed out from the site.
create or replace function public.staff_link_account(p_email text, p_store text, p_make_admin boolean default false) returns text
language plpgsql security definer set search_path = public
as $$
declare uid uuid;
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può farlo'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'Nessun account registrato con questa email'; end if;
  if p_make_admin then insert into admins (user_id, role) values (uid, 'staff') on conflict do nothing; end if;
  if p_store is not null and p_store <> '' then insert into store_members values (uid, p_store) on conflict do nothing; end if;
  return 'ok';
end $$;

-- Remove a store link or staff access (never the owner).
create or replace function public.staff_unlink_account(p_email text, p_store text) returns text
language plpgsql security definer set search_path = public
as $$
declare uid uuid;
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può farlo'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'Account non trovato'; end if;
  if p_store is not null and p_store <> '' then delete from store_members where user_id = uid and store_id = p_store;
  else delete from admins where user_id = uid and role = 'staff'; end if;
  return 'ok';
end $$;
revoke execute on function public.staff_unlink_account(text, text) from anon, public;
grant execute on function public.staff_unlink_account(text, text) to authenticated;

create or replace function public.staff_list_accounts() returns table(email text, store_id text, is_admin boolean)
language sql security definer set search_path = public
as $$
  select u.email::text, m.store_id, exists (select 1 from admins a where a.user_id = u.id)
  from auth.users u left join store_members m on m.user_id = u.id
  where private.is_owner() and (m.store_id is not null or exists (select 1 from admins a where a.user_id = u.id))
  order by 2 nulls first, 1;
$$;
