-- Bio up to 500 characters; Instagram-style usernames (a-z, 0-9, _ and .).
alter table public.profiles drop constraint profiles_bio_check;
alter table public.profiles add constraint profiles_bio_check check (char_length(bio) <= 500);
alter table public.profiles drop constraint profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (username ~ '^[a-z0-9_.]{3,30}$' and username !~ '^\.|\.$|\.\.');
notify pgrst, 'reload schema';
