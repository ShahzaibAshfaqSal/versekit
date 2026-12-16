-- Run in an isolated test database after applying the migrations.
begin;

insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222');

do $$
begin
  if has_function_privilege('authenticated', 'public.start_generation(uuid,uuid,text,jsonb)', 'execute')
    or has_function_privilege('anon', 'public.start_generation(uuid,uuid,text,jsonb)', 'execute')
    or has_function_privilege('authenticated', 'public.finish_generation(uuid,uuid,jsonb,text)', 'execute')
    or has_function_privilege('anon', 'public.finish_generation(uuid,uuid,jsonb,text)', 'execute') then
    raise exception 'Generation functions must be server-only';
  end if;
end;
$$;

-- Force an insert error to check rollback of the preceding balance update.
alter table public.generations add constraint test_save_failure check (output <> 'reject this insert');

set local role service_role;
do $$
declare
  u uuid := '11111111-1111-4111-8111-111111111111';
  other_user uuid := '22222222-2222-4222-8222-222222222222';
  job uuid := gen_random_uuid();
  original uuid := job;
  inputs jsonb := '{"idea":"a train"}';
  result jsonb;
begin
  assert public.start_generation(u, job, 'lyrics', inputs)->>'status' = 'started';
  assert public.start_generation(u, job, 'lyrics', inputs)->>'status' = 'pending';
  assert public.start_generation(u, job, 'lyrics', '{}')->>'status' = 'conflict';
  assert public.start_generation(u, gen_random_uuid(), 'prompt', inputs)->>'status' = 'busy';
  assert public.finish_generation(u, job, inputs, null)->>'status' = 'failed';
  assert (select credits from public.profiles where id = u) = 10;
  assert not exists (select from public.generations where user_id = u);

  job := gen_random_uuid();
  assert public.start_generation(u, job, 'lyrics', inputs)->>'status' = 'started';
  -- The first response arrives after a retry has already started.
  assert public.finish_generation(u, original, inputs, 'late original')->>'status' = 'failed';
  assert (select credits from public.profiles where id = u) = 10;
  begin
    perform public.finish_generation(u, job, inputs, 'reject this insert');
    raise exception 'Expected history insert to fail';
  exception when check_violation then null;
  end;
  assert (select credits from public.profiles where id = u) = 10;
  result := public.finish_generation(u, job, inputs, 'a song');
  assert result->>'status' = 'saved' and result->>'credits' = '5';
  assert public.finish_generation(u, job, inputs, 'second version') = result;
  assert public.start_generation(u, job, 'lyrics', inputs) = result;
  assert public.finish_generation(u, original, inputs, 'still too late')->>'status' = 'failed';
  assert (select credits from public.profiles where id = u) = 5;
  assert (select count(*) from public.generations where user_id = u) = 1;

  job := gen_random_uuid();
  assert public.start_generation(u, job, 'prompt', inputs)->>'status' = 'started';
  assert public.finish_generation(u, job, inputs, 'a prompt')->>'credits' = '3';
  assert public.start_generation(u, gen_random_uuid(), 'lyrics', inputs)->>'status' = 'insufficient';
  assert public.start_generation(u, gen_random_uuid(), 'prompt', inputs)->>'status' = 'rate_limit';

  assert public.start_generation(other_user, job, 'lyrics', inputs)->>'status' = 'started';
  update versekit_private.generation_requests set started_at = now() - interval '2 minutes'
    where user_id = other_user;
  assert public.start_generation(other_user, job, 'lyrics', inputs)->>'status' = 'expired';
  original := job;
  job := gen_random_uuid();
  assert public.start_generation(other_user, job, 'lyrics', inputs)->>'status' = 'started';
  assert public.finish_generation(other_user, original, inputs, 'too late')->>'status' = 'expired';
  assert (select credits from public.profiles where id = other_user) = 10;
  assert public.finish_generation(other_user, job, inputs, 'retry')->>'credits' = '5';
  assert (select count(*) from public.generations where user_id = other_user) = 1;

  insert into versekit_private.generation_requests (user_id, request_id, kind, input_hash, state)
    select u, gen_random_uuid(), 'lyrics', sha256('sample'), 'failed' from generate_series(1,2);
  assert public.start_generation(other_user, gen_random_uuid(), 'lyrics', inputs)->>'status' = 'rate_limit';
  insert into versekit_private.generation_requests (user_id, request_id, kind, input_hash, state, started_at)
    select u, gen_random_uuid(), 'lyrics', sha256('sample'), 'failed', now() - interval '1 hour'
    from generate_series(1,73);
  assert public.start_generation(other_user, gen_random_uuid(), 'lyrics', inputs)->>'status' = 'daily_limit';
end;
$$;

rollback;
