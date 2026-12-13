-- 033: the staff chooses whether a new league post is emailed to all members (posts.mail, default yes).
-- The post-mail Edge Function only mails posts with mail = true.
alter table public.posts add column if not exists mail boolean not null default true;
