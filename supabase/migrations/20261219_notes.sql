-- Goal D6: Notes table (draft/published)
create table if not exists notes (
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

create policy "anyone reads published notes"
  on notes for select to anon using (is_published = true);

create policy "owner reads all notes"
  on notes for select to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner inserts notes"
  on notes for insert to authenticated
  with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner updates notes"
  on notes for update to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner deletes notes"
  on notes for delete to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
