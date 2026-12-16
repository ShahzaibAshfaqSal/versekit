-- Run only in a disposable local Supabase database after the migration.
-- All test users and their data are rolled back.
begin;

insert into auth.users (id) values
  ('a1111111-1111-4111-a111-111111111111'),
  ('b2222222-2222-4222-b222-222222222222');

do $$
begin
  if (select count(*) from public.profiles where id in (
    'a1111111-1111-4111-a111-111111111111',
    'b2222222-2222-4222-b222-222222222222'
  ) and credits = 10) <> 2 then
    raise exception 'A signup did not receive 10 credits';
  end if;

  begin
    update public.profiles set credits = -1 where id = 'a1111111-1111-4111-a111-111111111111';
    raise exception 'A negative balance was accepted';
  exception when check_violation then null;
  end;

  begin
    insert into public.generations (user_id, kind, inputs, output, credits_spent)
    values ('a1111111-1111-4111-a111-111111111111', 'lyrics', '{}', 'test', 2);
    raise exception 'The wrong generation cost was accepted';
  exception when check_violation then null;
  end;
end;
$$;

insert into public.generations (user_id, kind, inputs, output, credits_spent) values
  ('a1111111-1111-4111-a111-111111111111', 'lyrics', '{}', 'first', 5),
  ('b2222222-2222-4222-b222-222222222222', 'prompt', '{}', 'second', 2),
  ('a1111111-1111-4111-a111-111111111111', 'prompt', '{}', 'first prompt', 2);

set local role authenticated;
set local request.jwt.claim.sub = 'a1111111-1111-4111-a111-111111111111';

do $$
begin
  if (select count(*) from public.profiles) <> 1
    or not exists (select from public.profiles where id = auth.uid())
    or (select count(*) from public.generations) <> 2
    or exists (select from public.generations where user_id <> auth.uid())
    or (select output from public.generations where kind = 'prompt') is distinct from 'first prompt'
    or not exists (select from public.generations where output = 'first') then
    raise exception 'Row ownership was not enforced';
  end if;

  begin
    update public.profiles set credits = 100 where id = auth.uid();
    raise exception 'A client could update credits';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.generations (user_id, kind, inputs, output, credits_spent)
    values (auth.uid(), 'prompt', '{}', 'client', 2);
    raise exception 'A client could insert history';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Switching accounts must also change the rows visible in history.
set local request.jwt.claim.sub = 'b2222222-2222-4222-b222-222222222222';
do $$
begin
  if (select count(*) from public.generations) <> 1
    or exists (select from public.generations where user_id <> auth.uid())
    or (select output from public.generations where kind = 'prompt') is distinct from 'second' then
    raise exception 'History leaked between accounts';
  end if;
end;
$$;

reset role;
set local role anon;
do $$
begin
  if has_table_privilege('public.profiles', 'select')
    or has_table_privilege('public.generations', 'select') then
    raise exception 'An anonymous client was granted access';
  end if;
end;
$$;

rollback;
