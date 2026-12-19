-- Goal D5: Photos table + Supabase Storage bucket
create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  public_url text not null,
  caption text not null default '' check (char_length(caption) <= 200),
  is_published boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table photos enable row level security;

create policy "anyone reads published photos"
  on photos for select to anon using (is_published = true);

create policy "owner reads all photos"
  on photos for select to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner inserts photos"
  on photos for insert to authenticated
  with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner updates photos"
  on photos for update to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner deletes photos"
  on photos for delete to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

create policy "public reads photos bucket"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'photos');

create policy "owner uploads photos bucket"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner deletes photos bucket"
  on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');
