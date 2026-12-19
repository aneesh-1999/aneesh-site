-- Goal D4: Projects table + seed data
create table if not exists projects (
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

create policy "anyone reads published projects"
  on projects for select to anon using (is_published = true);

create policy "owner reads all projects"
  on projects for select to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner inserts projects"
  on projects for insert to authenticated
  with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner updates projects"
  on projects for update to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner deletes projects"
  on projects for delete to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

insert into projects (name, platforms, description, links, style, is_published, sort_order)
select * from (
  values
    (
      'Sur Music',
      array['iOS','macOS'],
      'A native SwiftUI & Liquid Glass music player for iPhone and Mac — with synced lyrics, music videos, 10-band EQ, and stats.',
      '[{"label":"Website","url":"https://aneesh-1999.github.io/sur-music/"},{"label":"Mac code","url":"https://github.com/aneesh-1999/sur-music"},{"label":"iOS code","url":"https://github.com/aneesh-1999/sur-music-ios"}]'::jsonb,
      'music',
      true,
      1
    ),
    (
      'Leftovers',
      array['Android','iOS'],
      'A personal finance and household app that tells you what’s safe to spend today. Built with Kotlin for Android, and native iOS in progress.',
      '[{"label":"Download now","url":"https://github.com/aneesh-1999/Leftovers/releases/download/v1.8.7/Leftovers-1.8.7-release.apk"},{"label":"Source code","url":"https://github.com/aneesh-1999/Leftovers"}]'::jsonb,
      'left',
      true,
      2
    ),
    (
      'Next up',
      array[]::text[],
      'More finance tools and web apps. Every one aims to be free.',
      '[{"label":"Follow on GitHub","url":"https://github.com/aneesh-1999"}]'::jsonb,
      'mini',
      true,
      3
    )
) as v(name, platforms, description, links, style, is_published, sort_order)
where not exists (select 1 from projects);
