-- 037: stores can add a new deck name while entering the results of one of their tappe.
-- Finds the archetype by name or alias, or creates it (private.archetype_for, migration 026).
-- Allowed to staff/admin and to accounts linked to a store; the staff can merge names later (Archetipi).
create or replace function public.ensure_archetype(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Accedi per aggiungere un mazzo.'; end if;
  if not (private.is_admin() or exists (select 1 from public.store_members where user_id = auth.uid())) then
    raise exception 'Solo i negozi e lo staff possono aggiungere mazzi.';
  end if;
  return private.archetype_for(p_name);
end $$;
revoke all on function public.ensure_archetype(text) from public, anon;
grant execute on function public.ensure_archetype(text) to authenticated;
