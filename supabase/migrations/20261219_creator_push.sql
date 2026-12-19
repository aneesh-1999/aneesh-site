-- Allow any authenticated creator to manage their own Web Push subscriptions
drop policy if exists "owner reads push" on push_subscriptions;
drop policy if exists "owner inserts push" on push_subscriptions;
drop policy if exists "owner deletes push" on push_subscriptions;

create policy "user reads own push"
  on push_subscriptions for select to authenticated
  using (
    user_id = auth.uid()
    or (user_id is null and auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5')
  );

create policy "user inserts own push"
  on push_subscriptions for insert to authenticated
  with check (user_id = auth.uid());

create policy "user deletes own push"
  on push_subscriptions for delete to authenticated
  using (
    user_id = auth.uid()
    or (user_id is null and auth.uid() = '8c147751-4657-43c5-abaa-df168df951f5')
  );
