-- Profile pictures for players and stores (Supabase Storage, public bucket "avatars").
-- Paths: players/<player uuid>/<timestamp>.webp and stores/<store id>/<timestamp>.webp
alter table players add column avatar_url text;
alter table stores add column logo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/webp', 'image/jpeg', 'image/png']);

create function private.can_upload_avatar(path text) returns boolean
language sql stable security definer set search_path = public as $$
  select case (storage.foldername(path))[1]
    when 'players' then private.is_admin() or exists (
      select 1 from player_claims c where c.user_id = auth.uid() and c.status = 'approved' and c.player_id::text = (storage.foldername(path))[2])
    when 'stores' then private.can_edit_store((storage.foldername(path))[2])
    else false end
$$;
grant execute on function private.can_upload_avatar(text) to authenticated;

create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and private.can_upload_avatar(name));
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and private.can_upload_avatar(name));

-- Save the picture URL (only URLs of our own bucket, only for what you can edit).
create function public.set_avatar(p_kind text, p_id text, p_url text) returns void
language plpgsql security definer set search_path = public as $$
declare prefix text := 'https://znpdruvxaxnyrpuzrsvv.supabase.co/storage/v1/object/public/avatars/' || p_kind || '/' || p_id || '/';
begin
  if p_url is not null and left(p_url, length(prefix)) <> prefix then raise exception 'URL non valido'; end if;
  if not private.can_upload_avatar(p_kind || '/' || p_id || '/x') then raise exception 'Non puoi modificare questa immagine'; end if;
  if p_kind = 'players' then update players set avatar_url = p_url where id::text = p_id;
  elsif p_kind = 'stores' then update stores set logo_url = p_url where id = p_id;
  end if;
end $$;
revoke execute on function public.set_avatar(text, text, text) from anon, public;
grant execute on function public.set_avatar(text, text, text) to authenticated;

-- Cover image for stores only (same bucket, path stores/<store id>/...).
alter table stores add column cover_url text;
create function public.set_store_cover(p_store text, p_url text) returns void
language plpgsql security definer set search_path = public as $$
declare prefix text := 'https://znpdruvxaxnyrpuzrsvv.supabase.co/storage/v1/object/public/avatars/stores/' || p_store || '/';
begin
  if p_url is not null and left(p_url, length(prefix)) <> prefix then raise exception 'URL non valido'; end if;
  if not private.can_edit_store(p_store) then raise exception 'Non puoi modificare questo negozio'; end if;
  update stores set cover_url = p_url where id = p_store;
end $$;
revoke execute on function public.set_store_cover(text, text) from anon, public;
grant execute on function public.set_store_cover(text, text) to authenticated;

-- staff_approve_claim is unused since linking is trust-based.
revoke execute on function public.staff_approve_claim(uuid) from authenticated;
