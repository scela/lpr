-- Applied to the live project via MCP on 7/12/2026 (migration "player_claims_and_staff_tools").

-- A player account asks to be linked to a name in the rankings; staff approves.
create table player_claims (
  user_id uuid primary key references auth.users on delete cascade,
  email text default (auth.jwt() ->> 'email'),
  player_id uuid not null references players on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index one_approved_account_per_player on player_claims (player_id) where status = 'approved';
alter table player_claims enable row level security;
create policy own_read on player_claims for select using (user_id = auth.uid() or private.is_admin());
create policy own_insert on player_claims for insert with check (user_id = auth.uid() and status = 'pending');
create policy own_delete_pending on player_claims for delete using (user_id = auth.uid() and status <> 'approved');
create policy admin_update on player_claims for update using (private.is_admin()) with check (private.is_admin());
create policy admin_delete on player_claims for delete using (private.is_admin());

-- A linked player can hide/show their own name (GDPR opt-out). Only the "hidden" flag changes.
create function public.set_my_privacy(p_hidden boolean) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select player_id into pid from player_claims where user_id = auth.uid() and status = 'approved';
  if pid is null then raise exception 'Account non ancora collegato a un giocatore'; end if;
  update players set hidden = p_hidden where id = pid;
end $$;
revoke execute on function public.set_my_privacy(boolean) from anon, public;
grant execute on function public.set_my_privacy(boolean) to authenticated;

-- Staff tools: link a registered account (by email) to a store, or make it staff.
create function public.staff_link_account(p_email text, p_store text, p_make_admin boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not private.is_admin() then raise exception 'Solo lo staff può farlo'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'Nessun account registrato con questa email'; end if;
  if p_make_admin then insert into admins values (uid) on conflict do nothing; end if;
  if p_store is not null and p_store <> '' then insert into store_members values (uid, p_store) on conflict do nothing; end if;
  return 'ok';
end $$;
revoke execute on function public.staff_link_account(text, text, boolean) from anon, public;
grant execute on function public.staff_link_account(text, text, boolean) to authenticated;

-- Staff view of store accounts with their email.
create function public.staff_list_accounts() returns table (email text, store_id text, is_admin boolean)
language sql security definer set search_path = public as $$
  select u.email::text, m.store_id, exists (select 1 from admins a where a.user_id = u.id)
  from auth.users u left join store_members m on m.user_id = u.id
  where private.is_admin() and (m.store_id is not null or exists (select 1 from admins a where a.user_id = u.id))
  order by 2 nulls first, 1;
$$;
revoke execute on function public.staff_list_accounts() from anon, public;
grant execute on function public.staff_list_accounts() to authenticated;
