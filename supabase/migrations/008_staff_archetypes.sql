-- Staff can fix archetypes too (errors tied to tappe).
alter policy admin_all on archetypes using (private.is_admin()) with check (private.is_admin());
