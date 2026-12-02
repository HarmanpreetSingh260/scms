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

notify pgrst, 'reload schema';
