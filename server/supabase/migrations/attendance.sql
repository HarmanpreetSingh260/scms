create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  teacher_id uuid not null references public.users(id) on delete restrict,
  title text not null,
  session_date timestamptz not null default now(),
  expires_at timestamptz not null,
  password_hash text not null,
  is_open boolean not null default true,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  status text not null check (status in ('present', 'absent')),
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  unique (session_id, student_id)
);

create index if not exists attendance_sessions_course_id_idx
  on public.attendance_sessions(course_id, session_date desc);
create index if not exists attendance_sessions_teacher_id_idx
  on public.attendance_sessions(teacher_id, session_date desc);
create index if not exists attendance_records_student_id_idx
  on public.attendance_records(student_id, created_at desc);
create index if not exists attendance_records_session_id_idx
  on public.attendance_records(session_id);

drop trigger if exists attendance_sessions_set_updated_at on public.attendance_sessions;
create trigger attendance_sessions_set_updated_at
before update on public.attendance_sessions
for each row execute function public.set_updated_at();

alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;

grant all on public.attendance_sessions, public.attendance_records to service_role;

create or replace function public.mark_attendance_present(
  p_session_id uuid,
  p_student_id uuid
)
returns public.attendance_records
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  selected_session public.attendance_sessions%rowtype;
  new_record public.attendance_records%rowtype;
begin
  select * into selected_session
  from public.attendance_sessions
  where id = p_session_id
  for update;

  if not found or selected_session.is_open = false or selected_session.expires_at <= now() then
    raise exception 'Attendance session is closed or expired' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.enrollments
    where course_id = selected_session.course_id
      and student_id = p_student_id
      and status = 'active'
  ) then
    raise exception 'Student is not enrolled in this course' using errcode = 'P0002';
  end if;

  insert into public.attendance_records (session_id, student_id, status, checked_in_at)
  values (p_session_id, p_student_id, 'present', now())
  returning * into new_record;

  return new_record;
end;
$$;

create or replace function public.close_attendance_session(
  p_session_id uuid,
  p_teacher_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  selected_session public.attendance_sessions%rowtype;
begin
  select * into selected_session
  from public.attendance_sessions
  where id = p_session_id
  for update;

  if not found then
    raise exception 'Attendance session not found' using errcode = 'P0002';
  end if;

  if selected_session.teacher_id <> p_teacher_id then
    raise exception 'Teacher does not own this attendance session' using errcode = '42501';
  end if;

  if selected_session.is_open = false then
    return;
  end if;

  insert into public.attendance_records (session_id, student_id, status)
  select selected_session.id, enrollments.student_id, 'absent'
  from public.enrollments
  where enrollments.course_id = selected_session.course_id
    and enrollments.status = 'active'
  on conflict (session_id, student_id) do nothing;

  update public.attendance_sessions
  set is_open = false, closed_at = now()
  where id = selected_session.id;
end;
$$;

revoke all on function public.mark_attendance_present(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mark_attendance_present(uuid, uuid) to service_role;
revoke all on function public.close_attendance_session(uuid, uuid) from public, anon, authenticated;
grant execute on function public.close_attendance_session(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
