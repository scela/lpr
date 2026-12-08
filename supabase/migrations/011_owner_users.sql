-- Owner panel: every registered account with its roles and linked player.
create or replace function public.owner_list_users()
returns table(user_id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, confirmed boolean,
              role text, stores text[], player_id uuid, player_name text)
language sql security definer set search_path = public
as $$
  select u.id, u.email::text, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
         a.role, array(select m.store_id from store_members m where m.user_id = u.id order by 1), p.id, p.name
  from auth.users u
  left join admins a on a.user_id = u.id
  left join player_claims c on c.user_id = u.id and c.status = 'approved'
  left join players p on p.id = c.player_id
  where private.is_owner()
  order by u.created_at desc;
$$;
revoke execute on function public.owner_list_users() from anon, public;
grant execute on function public.owner_list_users() to authenticated;
