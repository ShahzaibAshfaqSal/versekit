begin;

-- Read the signed-in user's active request, or recover a specific result after a reload.
-- The private ledger stays inaccessible to clients. No update or new request is made.
create function public.generation_status(p_request_id uuid default null)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object(
      'id', r.request_id,
      'kind', r.kind,
      'status', case
        when r.state = 'pending' and r.started_at <= statement_timestamp() - interval '90 seconds'
          then 'expired'
        else r.state end,
      'inputs', g.inputs,
      'output', g.output
    )
    from versekit_private.generation_requests r
    left join public.generations g on g.id = r.generation_id and g.user_id = r.user_id
    where r.user_id = (select auth.uid())
      and (r.request_id = p_request_id or
        (r.state = 'pending' and r.started_at > statement_timestamp() - interval '90 seconds'))
    -- An active request takes priority over a stale browser marker.
    order by (r.state = 'pending' and r.started_at > statement_timestamp() - interval '90 seconds') desc
    limit 1
  ), jsonb_build_object('status', 'idle'));
$$;

revoke execute on function public.generation_status(uuid) from public, anon;
grant execute on function public.generation_status(uuid) to authenticated;

commit;
