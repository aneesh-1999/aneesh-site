-- Multi-user NGL: public creator profiles + recipient_id scoping on messages
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_url text,
  is_paused boolean not null default false,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "anyone reads public profiles"
  on profiles for select to anon, authenticated using (true);

create policy "user inserts own profile"
  on profiles for insert to authenticated
  with check (auth.uid() = id);

create policy "user updates own profile"
  on profiles for update to authenticated
  using (auth.uid() = id);

alter table messages
  add column if not exists recipient_id uuid references profiles(id) on delete cascade;

create index if not exists messages_recipient_id_idx on messages (recipient_id, created_at desc);

drop policy if exists "owner reads" on messages;
drop policy if exists "owner updates" on messages;
drop policy if exists "owner deletes" on messages;

create policy "recipient or owner reads messages"
  on messages for select to authenticated
  using (
    recipient_id = auth.uid()
    or (recipient_id is null and auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5')
  );

create policy "recipient or owner updates messages"
  on messages for update to authenticated
  using (
    recipient_id = auth.uid()
    or (recipient_id is null and auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5')
  );

create policy "recipient or owner deletes messages"
  on messages for delete to authenticated
  using (
    recipient_id = auth.uid()
    or (recipient_id is null and auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5')
  );
