# Workspace Rules

- Work only in `E:\Projects\BRX-Live`. Never access or modify `E:\Projects\BRX-AI`.
- Edit original files only. Do not create backups, duplicates, branches, or worktrees. Do not commit or push.
- Use pnpm only. Never print or hardcode secrets.
- Read each app's `AGENTS.md` before working in that app.
- `supabase/migrations/20270101000000_init.sql` is already applied remotely: never edit it. Add missing database changes only in new migration files. Never run `db push` or `db reset`.
