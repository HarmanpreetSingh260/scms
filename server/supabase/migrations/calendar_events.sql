alter table public.courses
  add column if not exists class_days smallint[] not null default '{}',
  add column if not exists class_start_date date,
  add column if not exists class_end_date date,
  add column if not exists class_start_time time,
  add column if not exists class_end_time time;

alter table public.semester_fees
  add column if not exists due_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'courses_class_days_valid'
  ) then
    alter table public.courses
      add constraint courses_class_days_valid
      check (class_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'courses_class_schedule_complete'
  ) then
    alter table public.courses
      add constraint courses_class_schedule_complete
      check (
        cardinality(class_days) = 0 or (
          class_start_date is not null
          and class_end_date is not null
          and class_start_time is not null
          and class_end_time is not null
          and class_start_date <= class_end_date
          and class_start_time < class_end_time
        )
      );
  end if;
end $$;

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

create index if not exists course_events_course_start_idx
  on public.course_events(course_id, starts_at);
create index if not exists assignments_course_due_idx
  on public.assignments(course_id, due_at);
create index if not exists notifications_user_schedule_idx
  on public.notifications(user_id, scheduled_for desc);
create index if not exists notifications_related_idx
  on public.notifications(related_type, related_id);

drop trigger if exists course_events_set_updated_at on public.course_events;
create trigger course_events_set_updated_at
before update on public.course_events
for each row execute function public.set_updated_at();

drop trigger if exists assignments_set_updated_at on public.assignments;
create trigger assignments_set_updated_at
before update on public.assignments
for each row execute function public.set_updated_at();

alter table public.course_events enable row level security;
alter table public.assignments enable row level security;
alter table public.notifications enable row level security;

grant all on public.course_events, public.assignments, public.notifications to service_role;

notify pgrst, 'reload schema';
