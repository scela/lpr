-- LPR gestionale: run once in Supabase SQL Editor.
-- 1) Only store accounts and admins may add players (not any signed-in user).
alter policy store_insert on players
  with check (private.is_admin() or exists (select 1 from store_members where user_id = auth.uid()));

-- 2) Saves all results of one tappa in a single transaction, replacing previous ones.
--    Runs with the caller's rights: RLS decides whether the store may write this tappa.
create or replace function public.save_tappa(p_event uuid, p_rounds smallint, p_top_size smallint, p_rows jsonb)
returns integer language plpgsql security invoker set search_path = public as $$
declare r jsonb; pid uuid; n integer := 0;
begin
  update events set rounds = p_rounds, top_size = p_top_size, submitted_at = now() where id = p_event;
  if not found then raise exception 'Tappa non trovata o non modificabile'; end if;
  delete from results where event_id = p_event;
  for r in select * from jsonb_array_elements(p_rows) loop
    if coalesce(trim(r->>'name'), '') = '' then continue; end if;
    pid := null;
    select id into pid from players
      where lower(name) = lower(trim(r->>'name'))
         or lower(trim(r->>'name')) in (select lower(a) from unnest(aliases) a)
      limit 1;
    if pid is null then
      insert into players(name) values (trim(r->>'name')) returning id into pid;
    end if;
    insert into results(event_id, player_id, swiss_points, made_top, standing, archetype_id, decklist)
    values (p_event, pid, (r->>'swiss_points')::smallint, coalesce((r->>'made_top')::boolean, false),
            nullif(r->>'standing', '')::smallint, nullif(r->>'archetype_id', ''), nullif(r->>'decklist', ''));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.save_tappa(uuid, smallint, smallint, jsonb) from anon, public;
grant execute on function public.save_tappa(uuid, smallint, smallint, jsonb) to authenticated;
