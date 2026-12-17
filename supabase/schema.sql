create table messages (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('ask','roast','feedback','contact')),
  body text not null check (char_length(body) between 1 and 1000),
  name text, email text, subject text,
  reply text,
  sender_ip text,
  sender_location text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table messages enable row level security;

-- Anonymous inserts go through the send-message Edge Function (Turnstile + rate limit).
-- Owner user id from Supabase Auth (Authentication > Users).
create policy "owner reads"   on messages for select to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner updates" on messages for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner deletes" on messages for delete to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

-- Short-lived hashed IP rate limit buckets (no raw IPs stored; pruned after 1 hour).
create table rate_limits (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index rate_limits_ip_hash_created_at_idx on rate_limits (ip_hash, created_at);
alter table rate_limits enable row level security;

-- Owner Web Push subscriptions (only the owner can manage their own subscriptions).
create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security;

create policy "owner reads push"   on push_subscriptions for select to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner inserts push" on push_subscriptions for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner deletes push" on push_subscriptions for delete to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

-- Live "Currently doing" status shown in the hero (public read, owner-only update).
create table site_status (
  id int primary key default 1 check (id = 1),
  status_text text not null check (char_length(status_text) between 1 and 140),
  updated_at timestamptz not null default now()
);
alter table site_status enable row level security;

create policy "anyone reads status" on site_status for select to anon, authenticated using (true);
create policy "owner updates status" on site_status for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
