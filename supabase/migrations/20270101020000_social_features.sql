-- Public creator cards expose only the non-sensitive profile columns below.
grant select (id, username, display_name, bio, avatar_url, created_at)
on public.profiles to anon;

create policy "Public can read named creator profiles"
on public.profiles for select to anon
using (username is not null and username <> '');

-- Follows are public for creator counts and follower/following lists.
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;

create policy "Anyone can read follows"
on public.follows for select to anon, authenticated
using (true);

create policy "Users can create their own follows"
on public.follows for insert to authenticated
with check (follower_id = (select auth.uid()));

create policy "Users can delete their own follows"
on public.follows for delete to authenticated
using (follower_id = (select auth.uid()));

-- A user may only read, create, or remove their own block records.
grant select, insert, delete on public.blocks to authenticated;

create policy "Users can read their own blocks"
on public.blocks for select to authenticated
using (blocker_id = (select auth.uid()));

create policy "Users can create their own blocks"
on public.blocks for insert to authenticated
with check (blocker_id = (select auth.uid()));

create policy "Users can delete their own blocks"
on public.blocks for delete to authenticated
using (blocker_id = (select auth.uid()));

-- Serialize social mutations for a pair. A follow racing with a block either
-- commits first and is removed by the block, or observes the block and fails.
create function public.reject_follow_across_block()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      least(new.follower_id::text, new.following_id::text) || ':' ||
      greatest(new.follower_id::text, new.following_id::text),
      0
    )
  );

  if exists (
    select 1
    from public.blocks as b
    where (b.blocker_id = new.follower_id and b.blocked_id = new.following_id)
       or (b.blocker_id = new.following_id and b.blocked_id = new.follower_id)
  ) then
    raise exception using
      errcode = '23514',
      message = 'A follow cannot be created while either user blocks the other.';
  end if;

  return new;
end;
$$;

create trigger follows_reject_blocked_pairs
before insert or update on public.follows
for each row execute function public.reject_follow_across_block();

create function public.lock_block_pair()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.blocker_id = new.blocked_id then
    raise exception using errcode = '23514', message = 'Users cannot block themselves.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      least(new.blocker_id::text, new.blocked_id::text) || ':' ||
      greatest(new.blocker_id::text, new.blocked_id::text),
      0
    )
  );
  return new;
end;
$$;

create trigger blocks_lock_social_pair
before insert or update on public.blocks
for each row execute function public.lock_block_pair();

create function public.remove_follows_for_blocked_pair()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows as f
  where (f.follower_id = new.blocker_id and f.following_id = new.blocked_id)
     or (f.follower_id = new.blocked_id and f.following_id = new.blocker_id);
  return null;
end;
$$;

create trigger blocks_remove_existing_follows
after insert or update on public.blocks
for each row execute function public.remove_follows_for_blocked_pair();

-- Clean up pairs already both followed and blocked before this migration.
delete from public.follows as f
using public.blocks as b
where (f.follower_id = b.blocker_id and f.following_id = b.blocked_id)
   or (f.follower_id = b.blocked_id and f.following_id = b.blocker_id);

create function public.search_public_creators(
  p_query text,
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  created_at timestamptz,
  total_count bigint
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  safe_query text;
begin
  safe_query := replace(
    replace(
      replace(coalesce(p_query, ''), pg_catalog.chr(92), pg_catalog.chr(92) || pg_catalog.chr(92)),
      '%', pg_catalog.chr(92) || '%'
    ),
    '_', pg_catalog.chr(92) || '_'
  );

  return query
  select
    p.id,
    p.username,
    p.display_name,
    p.bio,
    p.avatar_url,
    p.created_at,
    pg_catalog.count(*) over ()
  from public.profiles as p
  where p.username is not null
    and p.username <> ''
    and pg_catalog.length(pg_catalog.btrim(coalesce(p_query, ''))) >= 2
    and (
      p.username ilike '%' || safe_query || '%' escape pg_catalog.chr(92)
      or coalesce(p.display_name, '') ilike '%' || safe_query || '%' escape pg_catalog.chr(92)
    )
  order by p.username asc
  limit greatest(1, least(coalesce(p_limit, 12), 50))
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create function public.list_public_creators(
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  created_at timestamptz,
  total_count bigint
)
language sql
security invoker
set search_path = ''
as $$
  select
    p.id,
    p.username,
    p.display_name,
    p.bio,
    p.avatar_url,
    p.created_at,
    pg_catalog.count(*) over ()
  from public.profiles as p
  where p.username is not null and p.username <> ''
  order by p.created_at desc, p.username asc
  limit greatest(1, least(coalesce(p_limit, 12), 50))
  offset greatest(coalesce(p_offset, 0), 0)
$$;

create function public.list_creator_connections(
  p_username text,
  p_direction text,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  created_at timestamptz,
  total_count bigint
)
language sql
security invoker
set search_path = ''
as $$
  select
    person.id,
    person.username,
    person.display_name,
    person.bio,
    person.avatar_url,
    person.created_at,
    pg_catalog.count(*) over ()
  from public.follows as f
  join public.profiles as owner_profile
    on owner_profile.id = case
      when p_direction = 'followers' then f.following_id
      else f.follower_id
    end
  join public.profiles as person
    on person.id = case
      when p_direction = 'followers' then f.follower_id
      else f.following_id
    end
  where owner_profile.username = p_username
    and p_direction in ('followers', 'following')
    and person.username is not null
    and person.username <> ''
  order by f.created_at desc, person.username asc
  limit greatest(1, least(coalesce(p_limit, 20), 50))
  offset greatest(coalesce(p_offset, 0), 0)
$$;

revoke all on function public.search_public_creators(text, integer, integer) from public;
revoke all on function public.list_public_creators(integer, integer) from public;
revoke all on function public.list_creator_connections(text, text, integer, integer) from public;
grant execute on function public.search_public_creators(text, integer, integer) to anon, authenticated;
grant execute on function public.list_public_creators(integer, integer) to anon, authenticated;
grant execute on function public.list_creator_connections(text, text, integer, integer) to anon, authenticated;

revoke all on function public.reject_follow_across_block() from public, anon, authenticated;
revoke all on function public.lock_block_pair() from public, anon, authenticated;
revoke all on function public.remove_follows_for_blocked_pair() from public, anon, authenticated;

notify pgrst, 'reload schema';
