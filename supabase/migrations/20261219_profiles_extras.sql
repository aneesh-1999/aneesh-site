-- Add personal bio, per-creator blocked_words, and public profile_theme to profiles
alter table profiles
  add column if not exists bio text not null default '' check (char_length(bio) <= 160),
  add column if not exists blocked_words text[] not null default '{}',
  add column if not exists profile_theme text not null default 'default' check (profile_theme in ('default', 'sunset', 'neon', 'ocean', 'grape'));
