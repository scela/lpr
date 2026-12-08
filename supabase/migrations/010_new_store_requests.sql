-- A store not yet in the league can ask to join: the owner's approval creates it.
alter table access_requests add column if not exists new_store_name text, add column if not exists new_store_area text;
alter table access_requests drop constraint if exists access_requests_check;
alter table access_requests add constraint access_requests_target
  check (kind = 'staff' or store_id is not null or length(trim(coalesce(new_store_name, ''))) >= 2);

drop function if exists public.owner_list_requests();
create function public.owner_list_requests()
returns table(user_id uuid, email text, kind text, store_id text, new_store_name text, new_store_area text, created_at timestamptz)
language sql security definer set search_path = public
as $$
  select r.user_id, u.email::text, r.kind, r.store_id, r.new_store_name, r.new_store_area, r.created_at
  from access_requests r join auth.users u on u.id = r.user_id
  where private.is_owner() order by r.created_at;
$$;
revoke execute on function public.owner_list_requests() from anon, public;
grant execute on function public.owner_list_requests() to authenticated;

create or replace function public.owner_decide_request(p_user uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public
as $$
declare r access_requests; sid text; base text; n int := 1;
begin
  if not private.is_owner() then raise exception 'Solo il responsabile del sito può farlo'; end if;
  select * into r from access_requests where user_id = p_user;
  if r is null then raise exception 'Richiesta non trovata'; end if;
  if p_approve then
    if r.kind = 'staff' then
      insert into admins (user_id, role) values (r.user_id, 'staff') on conflict do nothing;
    else
      sid := r.store_id;
      if sid is null then
        -- New store: id = name in lowercase with dashes (same rule as the site), unique.
        base := trim(both '-' from regexp_replace(lower(translate(trim(r.new_store_name), 'àáèéìíòóùúÀÁÈÉÌÍÒÓÙÚ''', 'aaeeiioouuaaeeiioouu ')), '[^a-z0-9]+', '-', 'g'));
        sid := base;
        while exists (select 1 from stores where id = sid) loop n := n + 1; sid := base || '-' || n; end loop;
        insert into stores (id, name, area) values (sid, trim(r.new_store_name), nullif(trim(coalesce(r.new_store_area, '')), ''));
      end if;
      insert into store_members values (r.user_id, sid) on conflict do nothing;
    end if;
  end if;
  delete from access_requests where user_id = p_user;
end $$;
