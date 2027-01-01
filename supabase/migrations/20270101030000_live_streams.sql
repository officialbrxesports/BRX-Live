-- Streams are written by the API service only. Browser clients can read these
-- safe fields to render live cards and ended states.
update public.streams
set status = 'ended', ended_at = coalesce(ended_at, now())
where status = 'live';

alter table public.streams
  add column room_name text unique,
  add column last_heartbeat_at timestamptz;

update public.streams
set last_heartbeat_at = started_at
where last_heartbeat_at is null;

alter table public.streams
  alter column last_heartbeat_at set default now(),
  alter column last_heartbeat_at set not null;

create unique index streams_one_live_per_host_idx
on public.streams (host_id)
where status = 'live';

create policy "Public can read safe stream fields"
on public.streams for select to anon, authenticated
using (true);

grant select (id, host_id, title, status, started_at, ended_at)
on public.streams to anon, authenticated;
revoke insert, update, delete on public.streams from anon, authenticated;

notify pgrst, 'reload schema';
