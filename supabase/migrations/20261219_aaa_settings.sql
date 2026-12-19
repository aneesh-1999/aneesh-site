-- Goal D3: AAA controls (pause, per-tab toggles, blocked words, auto-delete)
create table if not exists aaa_settings (
  id int primary key default 1 check (id = 1),
  is_paused boolean not null default false,
  pause_message text not null default 'Taking a quick break — check back soon!',
  enabled_tabs jsonb not null default '{"ask":true,"roast":true,"feedback":true,"contact":true}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table aaa_settings enable row level security;

create policy "anyone reads aaa_settings"
  on aaa_settings for select to anon, authenticated using (true);

create policy "owner updates aaa_settings"
  on aaa_settings for update to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner inserts aaa_settings"
  on aaa_settings for insert to authenticated
  with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

insert into aaa_settings (id) values (1) on conflict (id) do nothing;

create table if not exists aaa_moderation (
  id int primary key default 1 check (id = 1),
  blocked_words text[] not null default '{}',
  auto_delete_days int check (auto_delete_days is null or auto_delete_days between 1 and 3650),
  updated_at timestamptz not null default now()
);

alter table aaa_moderation enable row level security;

create policy "owner reads aaa_moderation"
  on aaa_moderation for select to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner updates aaa_moderation"
  on aaa_moderation for update to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner inserts aaa_moderation"
  on aaa_moderation for insert to authenticated
  with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

insert into aaa_moderation (id) values (1) on conflict (id) do nothing;
