-- Goal D7: Site settings (hero line, contact links, visible sections, analytics link)
create table if not exists site_settings (
  id int primary key default 1 check (id = 1),
  hero_line text not null default 'Born in Chitwan, Nepal, and curious about everything. I build apps, take photos of everyday things, and keep a soft spot for old songs.',
  contact_links jsonb not null default '{
    "email": "mailto:work.anishdallakoti@gmail.com",
    "whatsapp": "https://wa.me/9779865236409",
    "instagram": "https://www.instagram.com/iam_aneesh.d/",
    "snapchat": "https://www.snapchat.com/add/aneesh_dc",
    "github": "https://github.com/aneesh-1999"
  }'::jsonb,
  visible_sections jsonb not null default '{
    "now": true,
    "work": true,
    "photos": true,
    "tools": true,
    "ask": true,
    "story": true,
    "contact": true
  }'::jsonb,
  analytics_url text not null default 'https://dash.cloudflare.com/',
  updated_at timestamptz not null default now()
);

alter table site_settings enable row level security;

create policy "anyone reads site_settings"
  on site_settings for select to anon, authenticated using (true);

create policy "owner updates site_settings"
  on site_settings for update to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner inserts site_settings"
  on site_settings for insert to authenticated
  with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

insert into site_settings (id) values (1) on conflict (id) do nothing;
