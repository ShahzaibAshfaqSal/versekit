begin;

-- Store only the request metadata needed for retries, limits and diagnostics.
create table versekit_private.generation_requests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  kind text not null check (kind in ('lyrics', 'prompt')),
  input_hash bytea not null,
  state text not null default 'pending' check (state in ('pending', 'saved', 'failed', 'expired')),
  started_at timestamptz not null default clock_timestamp(),
  generation_id uuid references public.generations(id) on delete cascade,
  primary key (user_id, request_id),
  check ((state = 'saved') = (generation_id is not null))
);

create index requests_by_time on versekit_private.generation_requests (started_at);
create unique index one_pending_request on versekit_private.generation_requests (user_id)
  where state = 'pending';

alter table versekit_private.generation_requests enable row level security;
revoke all on versekit_private.generation_requests from public, anon, authenticated;
grant usage on schema versekit_private to service_role;
grant select, insert, update on versekit_private.generation_requests to service_role;
grant select, update (credits) on public.profiles to service_role;
grant select, insert on public.generations to service_role;

create function public.start_generation(
  p_user_id uuid, p_request_id uuid, p_kind text, p_inputs jsonb
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  balance integer;
  price integer := case p_kind when 'lyrics' then 5 when 'prompt' then 2 end;
  fingerprint bytea := sha256(convert_to(p_inputs::text, 'UTF8'));
  prior versekit_private.generation_requests%rowtype;
  stamp timestamptz;
begin
  if price is null or jsonb_typeof(p_inputs) is distinct from 'object' then
    raise exception 'Invalid generation request';
  end if;

  select credits into strict balance from public.profiles where id = p_user_id for update;
  stamp := clock_timestamp();

  -- A crashed server must not leave a user locked out. Groq times out after 30s.
  update versekit_private.generation_requests set state = 'expired'
    where user_id = p_user_id and state = 'pending'
      and started_at <= stamp - interval '90 seconds';

  select * into prior from versekit_private.generation_requests
    where user_id = p_user_id and request_id = p_request_id;
  if found then
    if prior.kind <> p_kind or prior.input_hash <> fingerprint then
      return jsonb_build_object('status', 'conflict');
    end if;
    if prior.state = 'saved' then
      return jsonb_build_object('status', 'saved', 'credits', balance,
        'output', (select output from public.generations
                   where id = prior.generation_id and user_id = p_user_id));
    end if;
    return jsonb_build_object('status', prior.state);
  end if;

  if balance < price then
    return jsonb_build_object('status', 'insufficient', 'credits', balance);
  end if;
  if exists (select from versekit_private.generation_requests
             where user_id = p_user_id and state = 'pending') then
    return jsonb_build_object('status', 'busy');
  end if;

  -- Serialize only the short quota check and admission, never the external call.
  perform pg_advisory_xact_lock(68327, 1);
  stamp := clock_timestamp();
  if (select count(*) from versekit_private.generation_requests
      where started_at > stamp - interval '24 hours') >= 80 then
    return jsonb_build_object('status', 'daily_limit');
  end if;
  if (select count(*) from versekit_private.generation_requests
      where started_at > stamp - interval '1 minute') >= 6
    or (select count(*) from versekit_private.generation_requests
        where user_id = p_user_id and started_at > stamp - interval '1 minute') >= 3 then
    return jsonb_build_object('status', 'rate_limit');
  end if;

  insert into versekit_private.generation_requests (user_id, request_id, kind, input_hash)
    values (p_user_id, p_request_id, p_kind, fingerprint);
  return jsonb_build_object('status', 'started');
end;
$$;

create function public.finish_generation(
  p_user_id uuid, p_request_id uuid, p_inputs jsonb, p_output text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  balance integer;
  job versekit_private.generation_requests%rowtype;
  price integer;
  saved_id uuid;
begin
  -- Always acquire locks in the same order as start_generation.
  select credits into strict balance from public.profiles where id = p_user_id for update;
  select * into strict job from versekit_private.generation_requests
    where user_id = p_user_id and request_id = p_request_id for update;

  if job.input_hash is distinct from sha256(convert_to(p_inputs::text, 'UTF8')) then
    return jsonb_build_object('status', 'conflict');
  end if;
  if job.state = 'saved' then
    return jsonb_build_object('status', 'saved', 'credits', balance,
      'output', (select output from public.generations
                 where id = job.generation_id and user_id = p_user_id));
  end if;
  if job.state <> 'pending' then
    return jsonb_build_object('status', job.state);
  end if;
  if job.started_at <= clock_timestamp() - interval '90 seconds'
    or p_output is null or p_output !~ '[^[:space:]]' or length(p_output) > 12000 then
    update versekit_private.generation_requests set state = 'failed'
      where user_id = p_user_id and request_id = p_request_id;
    return jsonb_build_object('status', 'failed');
  end if;

  price := case job.kind when 'lyrics' then 5 when 'prompt' then 2 end;
  update public.profiles set credits = credits - price
    where id = p_user_id and credits >= price returning credits into balance;
  if not found then
    update versekit_private.generation_requests set state = 'failed'
      where user_id = p_user_id and request_id = p_request_id;
    return jsonb_build_object('status', 'insufficient');
  end if;

  -- Any failure here rolls back the debit in the same transaction.
  insert into public.generations (user_id, kind, inputs, output, credits_spent)
    values (p_user_id, job.kind, p_inputs, p_output, price) returning id into saved_id;
  update versekit_private.generation_requests set state = 'saved', generation_id = saved_id
    where user_id = p_user_id and request_id = p_request_id;
  return jsonb_build_object('status', 'saved', 'credits', balance, 'output', p_output);
end;
$$;

revoke execute on function public.start_generation(uuid, uuid, text, jsonb),
  public.finish_generation(uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.start_generation(uuid, uuid, text, jsonb),
  public.finish_generation(uuid, uuid, jsonb, text) to service_role;

commit;
