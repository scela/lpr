-- Posts with photos and attachments (PDF). Files live in the public bucket "posts":
-- league/<file> for league announcements (staff), <store_id>/<file> for store posts.
alter table public.posts add column if not exists media jsonb not null default '[]'::jsonb;  -- [{url, type, name}]
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posts', 'posts', true, 10485760, array['image/webp','image/jpeg','image/png','image/gif','application/pdf'])
on conflict (id) do nothing;
create or replace function private.can_upload_post_file(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select case (storage.foldername(path))[1]
    when 'league' then private.is_admin()
    else private.can_edit_store((storage.foldername(path))[1]) end
$$;
create policy posts_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and private.can_upload_post_file(name));
create policy posts_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and private.can_upload_post_file(name));
