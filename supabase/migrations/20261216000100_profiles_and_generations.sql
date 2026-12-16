begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  credits integer not null default 10 check (credits >= 0),
  created_at timestamptz not null default now()
);

create table public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('lyrics', 'prompt')),
  inputs jsonb not null check (jsonb_typeof(inputs) = 'object'),
  output text not null check (output ~ '[^[:space:]]'),
  credits_spent integer not null,
  created_at timestamptz not null default now(),
  constraint valid_generation_cost check (
    (kind = 'lyrics' and credits_spent = 5) or
    (kind = 'prompt' and credits_spent = 2)
  )
);

create index generations_user_recent_idx
  on public.generations (user_id, created_at desc, id desc);

alter table public.profiles enable row level security;
alter table public.generations enable row level security;

-- The client can read its own data but cannot issue credits or write history.
revoke all on public.profiles, public.generations from public, anon, authenticated;
grant select on public.profiles, public.generations to authenticated;

create policy "Read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

create policy "Read own generations" on public.generations
  for select to authenticated using (user_id = (select auth.uid()));

-- Keep the signup trigger outside the exposed API schema.
create schema versekit_private;
revoke all on schema versekit_private from public, anon, authenticated;

create function versekit_private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function versekit_private.create_profile() from public, anon, authenticated;

create trigger versekit_create_profile
  after insert on auth.users
  for each row execute function versekit_private.create_profile();

-- Include users who registered before this migration.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

commit;
