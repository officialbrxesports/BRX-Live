create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text, bio text check (char_length(bio) <= 300), avatar_url text,
  role text not null default 'user' check (role in ('user','moderator','admin')),
  created_at timestamptz not null default now()
);
create table public.follows (
  follower_id uuid references public.profiles(id) on delete cascade,
  following_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id), check (follower_id <> following_id)
);
create table public.blocks (
  blocker_id uuid references public.profiles(id) on delete cascade,
  blocked_id uuid references public.profiles(id) on delete cascade,
  primary key (blocker_id, blocked_id)
);
create table public.streams (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null, status text not null default 'live' check (status in ('live','ended')),
  started_at timestamptz not null default now(), ended_at timestamptz
);
create table public.stream_participants (
  stream_id uuid references public.streams(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text not null check (role in ('host','cohost')), status text not null default 'invited',
  primary key (stream_id, user_id)
);
create table public.chat_messages (
  id bigint generated always as identity primary key,
  stream_id uuid not null references public.streams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false, created_at timestamptz not null default now()
);
create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  stream_id uuid not null references public.streams(id) on delete cascade,
  file_path text, duration_seconds int, visibility text not null default 'private',
  expires_at timestamptz, created_at timestamptz not null default now()
);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  target_type text not null check (target_type in ('user','stream','message')),
  target_id text not null, reason text not null, status text not null default 'open',
  created_at timestamptz not null default now()
);
create table public.bans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null, expires_at timestamptz, created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null, data jsonb not null default '{}', read_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.device_tokens (
  token text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade
);
create table public.admin_actions (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null, target_id text, created_at timestamptz not null default now()
);

-- Security: sab tables par RLS. Baaki kaam API (secret key) se hoga.
do $$ declare t text; begin
  foreach t in array array['profiles','follows','blocks','streams','stream_participants','chat_messages',
    'recordings','reports','bans','notifications','device_tokens','admin_actions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

grant select on public.profiles to authenticated;
grant update (username, display_name, bio, avatar_url) on public.profiles to authenticated;
create policy "profiles read" on public.profiles for select to authenticated using (true);
create policy "profiles update own" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();