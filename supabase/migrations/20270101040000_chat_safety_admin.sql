-- API-only writes for chat, reactions, reports, bans and moderation.
alter table public.streams
  add column slow_mode_seconds integer not null default 3
  check (slow_mode_seconds between 0 and 60);

alter table public.chat_messages
  add column updated_at timestamptz not null default now();

create table public.stream_reactions (
  id bigint generated always as identity primary key,
  stream_id uuid not null references public.streams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('❤️', '😂', '🔥', '👏')),
  created_at timestamptz not null default now()
);

create index chat_messages_stream_created_idx
  on public.chat_messages (stream_id, created_at desc);
create index chat_messages_stream_user_created_idx
  on public.chat_messages (stream_id, user_id, created_at desc);
create index stream_reactions_stream_created_idx
  on public.stream_reactions (stream_id, created_at desc);

create table public.stream_mutes (
  stream_id uuid not null references public.streams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  muted_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (stream_id, user_id)
);

alter table public.chat_messages enable row level security;
alter table public.stream_reactions enable row level security;
alter table public.stream_mutes enable row level security;

revoke all on public.chat_messages from anon, authenticated;
revoke all on public.stream_reactions from anon, authenticated;
revoke all on public.stream_mutes from anon, authenticated;
grant all on public.chat_messages to service_role;
grant all on public.stream_reactions to service_role;
grant all on public.stream_mutes to service_role;

create function public.can_read_stream_chat(p_stream_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.streams as s
      where s.id = p_stream_id
        and s.status = 'live'
        and not exists (
          select 1 from public.bans as b
          where b.user_id = auth.uid()
            and (b.expires_at is null or b.expires_at > now())
        )
        and (
          s.host_id = auth.uid()
          or not exists (
            select 1 from public.blocks as b
            where (b.blocker_id = auth.uid() and b.blocked_id = s.host_id)
               or (b.blocker_id = s.host_id and b.blocked_id = auth.uid())
          )
        )
    )
$$;

revoke all on function public.can_read_stream_chat(uuid) from public;
grant execute on function public.can_read_stream_chat(uuid) to authenticated;

grant select (id, stream_id, user_id, body, hidden, created_at, updated_at)
  on public.chat_messages to authenticated;
create policy "Viewers can read visible live chat"
  on public.chat_messages for select to authenticated
  using (hidden = false and public.can_read_stream_chat(stream_id));

grant select (id, stream_id, user_id, emoji, created_at)
  on public.stream_reactions to authenticated;
create policy "Viewers can read live reactions"
  on public.stream_reactions for select to authenticated
  using (public.can_read_stream_chat(stream_id));

-- Realtime carries API-created rows only; clients have no INSERT/UPDATE/DELETE grants.
do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists (
    select 1 from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stream_reactions'
  ) then
    alter publication supabase_realtime add table public.stream_reactions;
  end if;
end $$;

create index reports_open_created_idx on public.reports (status, created_at desc);
notify pgrst, 'reload schema';
