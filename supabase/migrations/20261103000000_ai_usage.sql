-- The smart chat's daily limit: how many AI replies each account has used per day (India time).
-- Only a user id, a date and a count are kept, never anything that was said. Nothing reads the
-- table directly (RLS on, no policies); care-chat bumps it through use_ai_reply() with the
-- caller's own token, so an account can only ever spend its own count.

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  replies integer not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

-- Count one reply for the caller today and say whether it is within the limit of 30.
create or replace function public.use_ai_reply()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  used integer;
begin
  if caller is null then
    return false;
  end if;
  insert into public.ai_usage as usage (user_id, day, replies)
  values (caller, (now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (user_id, day) do update set replies = least(usage.replies + 1, 1000000)
  returning usage.replies into used;
  return used <= 30;
end;
$$;

revoke all on function public.use_ai_reply() from public, anon;
grant execute on function public.use_ai_reply() to authenticated;
