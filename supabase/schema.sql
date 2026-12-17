create table messages (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('ask','roast','feedback','contact')),
  body text not null check (char_length(body) between 1 and 1000),
  name text, email text, subject text,
  reply text,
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
