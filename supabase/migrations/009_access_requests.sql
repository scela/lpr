-- Stores and staff ask for access from the site; only the owner approves.
create table if not exists access_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kind text not null check (kind in ('store', 'staff')),
  store_id text references stores(id),
  created_at timestamptz not null default now(),
  check (kind = 'staff' or store_id is not null)
);
alter table access_requests enable row level security;
create policy own_read on access_requests for select using (user_id = auth.uid() or private.is_owner());
create policy own_insert on access_requests for insert with check (user_id = auth.uid());
create policy own_delete on access_requests for delete using (user_id = auth.uid() or private.is_owner());
grant select, insert, delete on access_requests to authenticated;

-- Owner's list, with the email of whoever asked.
create or replace function public.owner_list_requests() returns table(user_id uuid, email text, kind text, store_id text, created_at timestamptz)
language sql security definer set search_path = public
as $$
  select r.user_id, u.email::text, r.kind, r.store_id, r.created_at
  from access_requests r join auth.users u on u.id = r.user_id
  where private.is_owner() order by r.created_at;
$$;
revoke execute on function public.owner_list_requests() from anon, public;
grant execute on function public.owner_list_requests() to authenticated;

create or replace function public.owner_decide_request(p_user uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public
as $$
declare r access_requests;
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può farlo'; end if;
  select * into r from access_requests where user_id = p_user;
  if r is null then raise exception 'Richiesta non trovata'; end if;
  if p_approve then
    if r.kind = 'store' then insert into store_members values (r.user_id, r.store_id) on conflict do nothing;
    else insert into admins (user_id, role) values (r.user_id, 'staff') on conflict do nothing; end if;
  end if;
  delete from access_requests where user_id = p_user;
end $$;
revoke execute on function public.owner_decide_request(uuid, boolean) from anon, public;
grant execute on function public.owner_decide_request(uuid, boolean) to authenticated;
