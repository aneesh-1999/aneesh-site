create table messages (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('ask','roast','feedback','contact')),
  body text not null check (char_length(body) between 1 and 1000),
  name text, email text, subject text,
  reply text,
  is_read boolean not null default false,
  is_archived boolean not null default false,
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

-- Structured "Right now" card on / and /now (public read, owner-only write).
create table site_now (
  id int primary key default 1 check (id = 1),
  building text not null check (char_length(building) between 1 and 140),
  learning text not null check (char_length(learning) between 1 and 140),
  listening text not null check (char_length(listening) between 1 and 140),
  updated_at timestamptz not null default now()
);
alter table site_now enable row level security;

create policy "anyone reads site_now" on site_now for select to anon, authenticated using (true);
create policy "owner updates site_now" on site_now for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner inserts site_now" on site_now for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

-- AAA public controls & owner-only moderation settings.
create table aaa_settings (
  id int primary key default 1 check (id = 1),
  is_paused boolean not null default false,
  pause_message text not null default 'Taking a quick break — check back soon!',
  enabled_tabs jsonb not null default '{"ask":true,"roast":true,"feedback":true,"contact":true}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table aaa_settings enable row level security;
create policy "anyone reads aaa_settings" on aaa_settings for select to anon, authenticated using (true);
create policy "owner updates aaa_settings" on aaa_settings for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner inserts aaa_settings" on aaa_settings for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create table aaa_moderation (
  id int primary key default 1 check (id = 1),
  blocked_words text[] not null default '{}',
  auto_delete_days int check (auto_delete_days is null or auto_delete_days between 1 and 3650),
  updated_at timestamptz not null default now()
);
alter table aaa_moderation enable row level security;
create policy "owner reads aaa_moderation" on aaa_moderation for select to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner updates aaa_moderation" on aaa_moderation for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner inserts aaa_moderation" on aaa_moderation for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

-- Projects shown in the home bento grid (public reads published, owner manages all).
create table projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  platforms text[] not null default '{}',
  description text not null check (char_length(description) between 1 and 400),
  links jsonb not null default '[]'::jsonb,
  style text not null default 'default' check (style in ('music','left','mini','default')),
  is_published boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table projects enable row level security;
create policy "anyone reads published projects" on projects for select to anon using (is_published = true);
create policy "owner reads all projects" on projects for select to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner inserts projects" on projects for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner updates projects" on projects for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner deletes projects" on projects for delete to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

-- Photos gallery ("Through my lens") + Storage bucket.
create table photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  public_url text not null,
  caption text not null default '' check (char_length(caption) <= 200),
  is_published boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table photos enable row level security;
create policy "anyone reads published photos" on photos for select to anon using (is_published = true);
create policy "owner reads all photos" on photos for select to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner inserts photos" on photos for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner updates photos" on photos for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner deletes photos" on photos for delete to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

-- Notes (markdown posts; public reads published, owner manages drafts & published).
create table notes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$' and char_length(slug) between 1 and 80),
  title text not null check (char_length(title) between 1 and 140),
  body text not null check (char_length(body) between 1 and 10000),
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table notes enable row level security;
create policy "anyone reads published notes" on notes for select to anon using (is_published = true);
create policy "owner reads all notes" on notes for select to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner inserts notes" on notes for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner updates notes" on notes for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner deletes notes" on notes for delete to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

-- Site settings (hero copy, contact links, section visibility, analytics link).
create table site_settings (
  id int primary key default 1 check (id = 1),
  hero_line text not null default 'Born in Chitwan, Nepal, and curious about everything. I build apps, take photos of everyday things, and keep a soft spot for old songs.',
  contact_links jsonb not null default '{"email":"mailto:work.anishdallakoti@gmail.com","whatsapp":"https://wa.me/9779865236409","instagram":"https://www.instagram.com/iam_aneesh.d/","snapchat":"https://www.snapchat.com/add/aneesh_dc","github":"https://github.com/aneesh-1999"}'::jsonb,
  visible_sections jsonb not null default '{"now":true,"work":true,"photos":true,"tools":true,"ask":true,"story":true,"contact":true}'::jsonb,
  analytics_url text not null default 'https://dash.cloudflare.com/',
  updated_at timestamptz not null default now()
);
alter table site_settings enable row level security;
create policy "anyone reads site_settings" on site_settings for select to anon, authenticated using (true);
create policy "owner updates site_settings" on site_settings for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner inserts site_settings" on site_settings for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

-- Aggregate daily page views (no IP, cookie, or user agent).
create table page_views (
  day date not null default current_date,
  path text not null check (path in ('/','/aaa/','/now/','/notes/')),
  views int not null default 0,
  primary key (day, path)
);
alter table page_views enable row level security;
create policy "owner reads page_views" on page_views for select to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create or replace function record_visit(visit_path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if visit_path not in ('/', '/aaa/', '/now/', '/notes/') then
    return;
  end if;
  insert into page_views (day, path, views)
  values (current_date, visit_path, 1)
  on conflict (day, path)
  do update set views = page_views.views + 1;
end;
$$;
grant execute on function record_visit(text) to anon, authenticated;

-- Multi-user NGL creator profiles.
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_url text,
  is_paused boolean not null default false,
  created_at timestamptz not null default now()
);
alter table profiles enable row level security;
create policy "anyone reads public profiles" on profiles for select to anon, authenticated using (true);
create policy "user inserts own profile" on profiles for insert to authenticated with check (auth.uid() = id);
create policy "user updates own profile" on profiles for update to authenticated using (auth.uid() = id);

-- Public polls on /now (public read + vote_poll RPC, owner-only create/edit/delete).
create table polls (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(question) between 1 and 200),
  options jsonb not null,
  votes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table polls enable row level security;

create policy "anyone reads polls"  on polls for select to anon, authenticated using (true);
create policy "owner inserts polls" on polls for insert to authenticated with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner updates polls" on polls for update to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
create policy "owner deletes polls" on polls for delete to authenticated using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create or replace function vote_poll(poll_id uuid, option_index int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cur_options jsonb;
  cur_votes jsonb;
  opt_count int;
  cur_val int;
begin
  select options, votes into cur_options, cur_votes
  from polls where id = poll_id for update;

  if cur_options is null then
    raise exception 'Poll not found';
  end if;

  opt_count := jsonb_array_length(cur_options);
  if option_index < 0 or option_index >= opt_count then
    raise exception 'Invalid option';
  end if;

  while jsonb_array_length(cur_votes) < opt_count loop
    cur_votes := cur_votes || '0'::jsonb;
  end loop;

  cur_val := coalesce((cur_votes->>option_index)::int, 0) + 1;
  cur_votes := jsonb_set(cur_votes, array[option_index::text], to_jsonb(cur_val));

  update polls set votes = cur_votes where id = poll_id;
  return cur_votes;
end;
$$;
