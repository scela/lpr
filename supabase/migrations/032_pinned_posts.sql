-- 032: "pinging" league posts (posts.pinned): a banner on every page of the site. Only the owner sets it.
-- Owner-only flags (featured, pinned) are now kept by a trigger instead of the RLS check, so staff can
-- edit a featured/pinned post without errors: for non-owners the flags simply keep their old value.
alter table public.posts add column if not exists pinned boolean not null default false;

create or replace function private.posts_owner_flags() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.store_id is not null then new.pinned := false; end if;
  if auth.uid() is null or private.is_owner() then return new; end if;   -- service role / owner
  if tg_op = 'INSERT' then new.featured := false; new.pinned := false;
  else new.featured := old.featured; new.pinned := old.pinned; end if;
  return new;
end $$;

drop trigger if exists posts_owner_flags on public.posts;
create trigger posts_owner_flags before insert or update on public.posts
  for each row execute function private.posts_owner_flags();

alter policy store_posts on public.posts
  with check (private.can_edit_store(store_id) or (store_id is null and private.is_admin()));
