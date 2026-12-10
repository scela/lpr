-- "Chiudi la stagione" / "Riapri": all staff, not only the owner (Francesco's decision 10/12).
create or replace function public.close_season(p_season text, p_final jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Solo lo staff può chiudere una stagione'; end if;
  update seasons set closed_at = now(), final = p_final where id = p_season and closed_at is null;
  if not found then raise exception 'Stagione non trovata o già chiusa'; end if;
end $$;

create or replace function public.reopen_season(p_season text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Solo lo staff può riaprire una stagione'; end if;
  update seasons set closed_at = null, final = null where id = p_season;
end $$;
