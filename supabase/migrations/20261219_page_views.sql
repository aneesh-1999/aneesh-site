-- Built-in privacy-safe visitor counter (date + path + count only; no IP/cookie/UA)
create table if not exists page_views (
  day date not null default current_date,
  path text not null check (path in ('/','/aaa/','/now/','/notes/')),
  views int not null default 0,
  primary key (day, path)
);

alter table page_views enable row level security;

create policy "owner reads page_views"
  on page_views for select to authenticated
  using (auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5');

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
