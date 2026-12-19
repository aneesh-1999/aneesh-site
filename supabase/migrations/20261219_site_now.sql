-- Goal C: extend single-line site_status into structured site_now
create table if not exists site_now (
  id int primary key default 1 check (id = 1),
  building text not null check (char_length(building) between 1 and 140),
  learning text not null check (char_length(learning) between 1 and 140),
  listening text not null check (char_length(listening) between 1 and 140),
  updated_at timestamptz not null default now()
);

alter table site_now enable row level security;

create policy "anyone reads site_now"
  on site_now for select to anon, authenticated using (true);

create policy "owner updates site_now"
  on site_now for update to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

create policy "owner inserts site_now"
  on site_now for insert to authenticated
  with check (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

insert into site_now (id, building, learning, listening)
values (
  1,
  coalesce((select status_text from site_status where id = 1), 'Leftovers for iOS, and this website.'),
  'Full-stack development.',
  'Old classic songs.'
)
on conflict (id) do nothing;
