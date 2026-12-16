-- Use an isolated database after all migrations.
begin;
insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222');

do $$
begin
  assert not has_function_privilege('anon', 'public.generation_status(uuid)', 'execute');
  assert not has_table_privilege('authenticated', 'versekit_private.generation_requests', 'select');
end;
$$;

set local role service_role;
select public.start_generation('11111111-1111-4111-8111-111111111111',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'prompt', '{"idea":"rain"}');

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
do $$
begin
  assert public.generation_status()->>'status' = 'pending';
  assert public.generation_status()->>'kind' = 'prompt';
  assert public.generation_status(gen_random_uuid())->>'status' = 'pending';
  assert (select credits from public.profiles where id = auth.uid()) = 10;
end;
$$;

set local role service_role;
select public.finish_generation('11111111-1111-4111-8111-111111111111',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd', '{"idea":"rain"}', 'saved music prompt');

set local role authenticated;
do $$
declare
  job uuid := 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
begin
  assert public.generation_status()->>'status' = 'idle';
  assert public.generation_status(job)->>'status' = 'saved';
  assert public.generation_status(job)->>'output' = 'saved music prompt';
  assert public.generation_status(job)->'inputs'->>'idea' = 'rain';
  assert (select credits from public.profiles where id = auth.uid()) = 8;
end;
$$;

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
do $$
begin
  assert public.generation_status('dddddddd-dddd-4ddd-8ddd-dddddddddddd') = '{"status":"idle"}'::jsonb;
end;
$$;

set local role service_role;
select public.start_generation('22222222-2222-4222-8222-222222222222',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'lyrics', '{}');
update versekit_private.generation_requests set started_at = statement_timestamp() - interval '91 seconds'
  where request_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

set local role authenticated;
do $$
begin
  assert public.generation_status()->>'status' = 'idle';
  assert public.generation_status('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')->>'status' = 'expired';
  assert (select credits from public.profiles where id = auth.uid()) = 10;
end;
$$;

rollback;
