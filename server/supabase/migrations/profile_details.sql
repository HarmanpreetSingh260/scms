alter table public.users
  add column if not exists date_of_birth date,
  add column if not exists college_name text,
  add column if not exists urn text;

notify pgrst, 'reload schema';
