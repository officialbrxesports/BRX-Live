-- Users read their own notifications and may only mark them read.
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;
create policy "notifications read own" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications mark own read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

-- The role column is private.
revoke select on public.profiles from authenticated;
grant select (id, username, display_name, bio, avatar_url, created_at) on public.profiles to authenticated;

notify pgrst, 'reload schema';
