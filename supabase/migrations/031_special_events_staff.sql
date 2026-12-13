-- 031: all staff can edit the special events of the Calendario (site_content key 'special-events'),
-- like the Hall of Fame. The staff list stays owner-only.
alter policy staff_write on public.site_content
  with check (private.is_owner() or (key in ('hall-of-fame', 'special-events') and private.is_admin()));
alter policy staff_update on public.site_content
  using (private.is_owner() or (key in ('hall-of-fame', 'special-events') and private.is_admin()))
  with check (private.is_owner() or (key in ('hall-of-fame', 'special-events') and private.is_admin()));
