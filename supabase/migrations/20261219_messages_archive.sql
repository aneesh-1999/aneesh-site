-- Goal D2: add archive flag to messages
alter table messages
  add column if not exists is_archived boolean not null default false;
