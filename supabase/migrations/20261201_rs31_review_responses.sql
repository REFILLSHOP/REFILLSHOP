alter table public.rs23_reviews add column if not exists admin_reply text;
alter table public.rs23_reviews add column if not exists replied_at timestamptz;
alter table public.rs23_reviews add constraint rs23_reply_length check (admin_reply is null or char_length(admin_reply) between 1 and 500);
