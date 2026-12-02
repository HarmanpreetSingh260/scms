create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  full_name text not null,
  role text not null default 'student'
    check (role in ('student', 'teacher', 'admin')),
  phone text,
  avatar text,
  date_of_birth date,
  college_name text,
  urn text,
  bio text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  enrollment_year integer,
  semester smallint check (semester between 1 and 8),
  gpa numeric(3, 2) not null default 0 check (gpa between 0 and 4),
  total_credits integer not null default 0 check (total_credits >= 0),
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teacher_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  department text,
  qualifications text,
  experience numeric,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  course_code text not null unique check (course_code = upper(course_code)),
  course_name text not null,
  description text not null,
  credits smallint not null check (credits between 1 and 4),
  teacher_id uuid not null references public.users(id) on delete restrict,
  semester smallint not null check (semester between 1 and 8),
  schedule text,
  class_days smallint[] not null default '{}',
  class_start_date date,
  class_end_date date,
  class_start_time time,
  class_end_time time,
  capacity integer not null default 50 check (capacity >= 1),
  current_enrollment integer not null default 0 check (current_enrollment >= 0),
  total_enrolled integer not null default 0 check (total_enrolled >= 0),
  is_active boolean not null default true,
  constraint courses_class_days_valid
    check (class_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  constraint courses_class_schedule_complete
    check (
    cardinality(class_days) = 0 or (
      class_start_date is not null
      and class_end_date is not null
      and class_start_time is not null
      and class_end_time is not null
      and class_start_date <= class_end_date
      and class_start_time < class_end_time
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  enrollment_date timestamptz not null default now(),
  status text not null default 'active'
    check (status in ('active', 'completed', 'dropped')),
  grade text check (grade in ('A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F')),
  grade_points numeric(3, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, course_id)
);

create table if not exists public.semester_fees (
  semester smallint primary key check (semester between 1 and 8),
  amount numeric(10, 2) not null check (amount > 0),
  due_at timestamptz,
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.semester_fee_payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null constraint semester_fee_payments_student_id_fkey
    references public.users(id) on delete cascade,
  semester smallint not null check (semester between 1 and 8),
  amount numeric(10, 2) not null check (amount > 0),
  payment_reference text not null check (length(payment_reference) between 1 and 100),
  status text not null default 'pending' check (status in ('pending', 'paid', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, semester)
);

create table if not exists public.course_events (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  created_by uuid not null references public.users(id) on delete restrict,
  title text not null check (length(title) between 1 and 160),
  description text not null default '',
  event_type text not null default 'event'
    check (event_type in ('event', 'exam', 'practical', 'other')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  created_by uuid not null references public.users(id) on delete restrict,
  title text not null check (length(title) between 1 and 160),
  description text not null default '',
  due_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  notification_type text not null,
  title text not null,
  message text not null,
  href text not null default '/calendar',
  scheduled_for timestamptz not null default now(),
  related_type text not null,
  related_id text not null,
  notification_key text not null unique,
  is_cancelled boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists courses_semester_idx on public.courses(semester);
create index if not exists courses_teacher_id_idx on public.courses(teacher_id);
create index if not exists enrollments_student_id_idx on public.enrollments(student_id);
create index if not exists enrollments_course_id_idx on public.enrollments(course_id);
create index if not exists semester_fee_payments_status_idx
  on public.semester_fee_payments(status, submitted_at);
create index if not exists course_events_course_start_idx
  on public.course_events(course_id, starts_at);
create index if not exists assignments_course_due_idx
  on public.assignments(course_id, due_at);
create index if not exists notifications_user_schedule_idx
  on public.notifications(user_id, scheduled_for desc);
create index if not exists notifications_related_idx
  on public.notifications(related_type, related_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists users_set_updated_at on public.users;
create trigger users_set_updated_at
before update on public.users
for each row execute function public.set_updated_at();

drop trigger if exists student_profiles_set_updated_at on public.student_profiles;
create trigger student_profiles_set_updated_at
before update on public.student_profiles
for each row execute function public.set_updated_at();

drop trigger if exists teacher_profiles_set_updated_at on public.teacher_profiles;
create trigger teacher_profiles_set_updated_at
before update on public.teacher_profiles
for each row execute function public.set_updated_at();

drop trigger if exists courses_set_updated_at on public.courses;
create trigger courses_set_updated_at
before update on public.courses
for each row execute function public.set_updated_at();

drop trigger if exists enrollments_set_updated_at on public.enrollments;
create trigger enrollments_set_updated_at
before update on public.enrollments
for each row execute function public.set_updated_at();

drop trigger if exists semester_fees_set_updated_at on public.semester_fees;
create trigger semester_fees_set_updated_at
before update on public.semester_fees
for each row execute function public.set_updated_at();

drop trigger if exists semester_fee_payments_set_updated_at on public.semester_fee_payments;
create trigger semester_fee_payments_set_updated_at
before update on public.semester_fee_payments
for each row execute function public.set_updated_at();

drop trigger if exists course_events_set_updated_at on public.course_events;
create trigger course_events_set_updated_at
before update on public.course_events
for each row execute function public.set_updated_at();

drop trigger if exists assignments_set_updated_at on public.assignments;
create trigger assignments_set_updated_at
before update on public.assignments
for each row execute function public.set_updated_at();

create or replace function public.create_profile_for_user()
returns trigger
language plpgsql
as $$
begin
  if new.role = 'student' then
    insert into public.student_profiles (user_id, enrollment_year)
    values (new.id, extract(year from now())::integer)
    on conflict (user_id) do nothing;
  elsif new.role = 'teacher' then
    insert into public.teacher_profiles (user_id)
    values (new.id)
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists users_create_profile_after_insert on public.users;
create trigger users_create_profile_after_insert
after insert on public.users
for each row execute function public.create_profile_for_user();

drop trigger if exists users_create_profile_after_role_update on public.users;
create trigger users_create_profile_after_role_update
after update of role on public.users
for each row
when (old.role is distinct from new.role)
execute function public.create_profile_for_user();

create or replace function public.update_course_enrollment_counts()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    update public.courses
    set current_enrollment = current_enrollment + 1,
        total_enrolled = total_enrolled + 1
    where id = new.course_id;
    return new;
  end if;

  update public.courses
  set current_enrollment = greatest(current_enrollment - 1, 0)
  where id = old.course_id;
  return old;
end;
$$;

drop trigger if exists enrollments_update_course_counts on public.enrollments;
create trigger enrollments_update_course_counts
after insert or delete on public.enrollments
for each row execute function public.update_course_enrollment_counts();

create or replace function public.enroll_course(p_student_id uuid, p_course_id uuid)
returns public.enrollments
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  selected_course public.courses%rowtype;
  new_enrollment public.enrollments%rowtype;
  assigned_semester smallint;
begin
  select * into selected_course
  from public.courses
  where id = p_course_id and is_active = true
  for update;

  if not found then
    raise exception 'Course not found' using errcode = 'P0002';
  end if;

  if selected_course.current_enrollment >= selected_course.capacity then
    raise exception 'Course is at full capacity' using errcode = 'P0001';
  end if;

  select semester into assigned_semester
  from public.student_profiles
  where user_id = p_student_id
  for update;

  if not found or assigned_semester is null or assigned_semester <> selected_course.semester then
    raise exception 'Course is outside the student assigned semester' using errcode = 'P0003';
  end if;

  insert into public.enrollments (student_id, course_id)
  values (p_student_id, p_course_id)
  returning * into new_enrollment;

  return new_enrollment;
end;
$$;

revoke all on function public.enroll_course(uuid, uuid) from public, anon, authenticated;
grant execute on function public.enroll_course(uuid, uuid) to service_role;

alter table public.users enable row level security;
alter table public.student_profiles enable row level security;
alter table public.teacher_profiles enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.semester_fees enable row level security;
alter table public.semester_fee_payments enable row level security;
alter table public.course_events enable row level security;
alter table public.assignments enable row level security;
alter table public.notifications enable row level security;

grant usage on schema public to service_role;
grant all on public.users, public.student_profiles, public.teacher_profiles,
  public.courses, public.enrollments, public.semester_fees,
  public.semester_fee_payments, public.course_events, public.assignments,
  public.notifications to service_role;

notify pgrst, 'reload schema';
