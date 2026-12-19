-- Ensure a browser push endpoint belongs only to the currently signed-in user
create or replace function claim_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  delete from push_subscriptions where endpoint = p_endpoint and user_id is distinct from auth.uid();
  insert into push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = auth.uid(),
        p256dh = excluded.p256dh,
        auth = excluded.auth;
end;
$$;

grant execute on function claim_push_subscription(text, text, text) to authenticated;

create or replace function unclaim_push_subscription(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
end;
$$;

grant execute on function unclaim_push_subscription(text) to authenticated;
