-- Give back a smart-chat reply that was counted but never came (Google busy or down), so failed
-- tries do not use up the day's 30. Only the service role may call it: the edge functions call it
-- with the project's secret key after a failed model call. A caller's own token cannot, so the
-- limit cannot be undone from the phone.

create or replace function public.refund_ai_reply(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ai_usage
  set replies = greatest(replies - 1, 0)
  where user_id = p_user
    and day = (now() at time zone 'Asia/Kolkata')::date;
end;
$$;

revoke all on function public.refund_ai_reply(uuid) from public, anon, authenticated;
grant execute on function public.refund_ai_reply(uuid) to service_role;
