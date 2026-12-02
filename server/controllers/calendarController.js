const { getSupabase } = require('../config/database');
const { mapCourse } = require('../utils/records');
const { notifyNewEvent, notifyNewAssignment } = require('../utils/notifications');

const EVENT_SELECT = '*,course:courses!course_events_course_id_fkey(id,course_code,course_name,teacher_id)';
const ASSIGNMENT_SELECT = '*,course:courses!assignments_course_id_fkey(id,course_code,course_name,teacher_id)';
const EVENT_TYPES = ['event', 'exam', 'practical', 'other'];

const parseDate = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const mapCourseSummary = (course) => course && ({
  _id: course.id,
  courseCode: course.course_code,
  courseName: course.course_name,
  teacherId: course.teacher_id
});

const mapEvent = (event) => ({
  _id: event.id,
  courseId: event.course_id,
  course: mapCourseSummary(event.course),
  title: event.title,
  description: event.description,
  eventType: event.event_type,
  startsAt: event.starts_at,
  endsAt: event.ends_at,
  createdAt: event.created_at
});

const mapAssignment = (assignment) => ({
  _id: assignment.id,
  courseId: assignment.course_id,
  course: mapCourseSummary(assignment.course),
  title: assignment.title,
  description: assignment.description,
  dueAt: assignment.due_at,
  createdAt: assignment.created_at
});

const getCourse = async (courseId, user) => {
  const { data: course, error } = await getSupabase()
    .from('courses')
    .select('id,course_code,course_name,teacher_id')
    .eq('id', courseId)
    .maybeSingle();

  if (error) throw error;
  if (!course) return { response: { status: 404, message: 'Course not found' } };
  if (user.role !== 'teacher' || course.teacher_id !== user._id) {
    return { response: { status: 403, message: 'Only the course teacher can add events or assignment deadlines' } };
  }
  return { course };
};

const courseIdsForUser = async (user) => {
  const supabase = getSupabase();
  if (user.role === 'admin') {
    const { data: courses, error } = await supabase.from('courses').select('id').eq('is_active', true);
    if (error) throw error;
    return courses.map((course) => course.id);
  }

  if (user.role === 'teacher') {
    const { data: courses, error } = await supabase
      .from('courses').select('id').eq('teacher_id', user._id).eq('is_active', true);
    if (error) throw error;
    return courses.map((course) => course.id);
  }

  const { data: enrollments, error } = await supabase
    .from('enrollments').select('course_id')
    .eq('student_id', user._id)
    .eq('status', 'active');
  if (error) throw error;
  return [...new Set(enrollments.map((enrollment) => enrollment.course_id))];
};

exports.getCalendar = async (req, res) => {
  try {
    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);
    if (!from || !to || from >= to || to - from > 93 * 24 * 60 * 60 * 1000) {
      return res.status(400).json({
        success: false,
        message: 'Provide a valid calendar range of 93 days or less'
      });
    }

    const supabase = getSupabase();
    const courseIds = await courseIdsForUser(req.user);
    const emptyResult = Promise.resolve({ data: [], error: null });
    const fromIso = from.toISOString();
    const toIso = to.toISOString();

    let feeQuery = supabase.from('semester_fees').select('semester,amount,due_at')
      .not('due_at', 'is', null)
      .gte('due_at', fromIso)
      .lt('due_at', toIso);
    if (req.user.role === 'student') {
      const { data: profile, error: profileError } = await supabase
        .from('student_profiles')
        .select('semester')
        .eq('user_id', req.user._id)
        .maybeSingle();

      if (profileError) throw profileError;
      feeQuery = profile?.semester
        ? feeQuery.eq('semester', profile.semester)
        : emptyResult;
    }

    const [
      courseResult,
      eventResult,
      assignmentResult,
      attendanceResult,
      feeResult
    ] = await Promise.all([
      courseIds.length
        ? supabase.from('courses').select('*').in('id', courseIds)
        : emptyResult,
      courseIds.length
        ? supabase.from('course_events').select(EVENT_SELECT).in('course_id', courseIds)
          .gte('starts_at', fromIso).lt('starts_at', toIso)
          .order('starts_at', { ascending: true }).limit(500)
        : emptyResult,
      courseIds.length
        ? supabase.from('assignments').select(ASSIGNMENT_SELECT).in('course_id', courseIds)
          .gte('due_at', fromIso).lt('due_at', toIso)
          .order('due_at', { ascending: true }).limit(500)
        : emptyResult,
      courseIds.length
        ? supabase.from('attendance_sessions')
          .select('id,course_id,title,session_date,expires_at,course:courses!attendance_sessions_course_id_fkey(id,course_code,course_name,teacher_id)')
          .in('course_id', courseIds)
          .gte('expires_at', fromIso).lt('expires_at', toIso)
          .order('expires_at', { ascending: true }).limit(500)
        : emptyResult,
      feeQuery
    ]);

    if (courseResult.error) throw courseResult.error;
    if (eventResult.error) throw eventResult.error;
    if (assignmentResult.error) throw assignmentResult.error;
    if (attendanceResult.error) throw attendanceResult.error;
    if (feeResult.error) throw feeResult.error;

    res.status(200).json({
      success: true,
      courses: courseResult.data.map(mapCourse),
      events: eventResult.data.map(mapEvent),
      assignments: assignmentResult.data.map(mapAssignment),
      attendanceSessions: attendanceResult.data.map((session) => ({
        _id: session.id,
        courseId: session.course_id,
        course: mapCourseSummary(session.course),
        title: session.title,
        sessionDate: session.session_date,
        expiresAt: session.expires_at
      })),
      feeDeadlines: feeResult.data.map((fee) => ({
        semester: fee.semester,
        amount: fee.amount,
        dueAt: fee.due_at
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createEvent = async (req, res) => {
  try {
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const eventType = body.eventType || 'event';
    const startsAt = parseDate(body.startsAt);
    const endsAt = parseDate(body.endsAt);

    if (!body.courseId || !title || title.length > 160 || description.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Provide a course, a title up to 160 characters, and a description up to 2,000 characters'
      });
    }
    if (!EVENT_TYPES.includes(eventType)) {
      return res.status(400).json({ success: false, message: 'Invalid event type' });
    }
    if (!startsAt || !endsAt || startsAt <= new Date() || endsAt <= startsAt) {
      return res.status(400).json({
        success: false,
        message: 'Choose a future start time and an end time after it'
      });
    }

    const authorization = await getCourse(body.courseId, req.user);
    if (authorization.response) {
      return res.status(authorization.response.status).json({
        success: false,
        message: authorization.response.message
      });
    }

    const { data: event, error } = await getSupabase()
      .from('course_events')
      .insert({
        course_id: body.courseId,
        created_by: req.user._id,
        title,
        description,
        event_type: eventType,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString()
      })
      .select(EVENT_SELECT)
      .single();

    if (error) throw error;
    await notifyNewEvent(event, authorization.course);

    res.status(201).json({
      success: true,
      message: 'Event scheduled',
      event: mapEvent(event)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createAssignment = async (req, res) => {
  try {
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const dueAt = parseDate(body.dueAt);

    if (!body.courseId || !title || title.length > 160 || description.length > 4000) {
      return res.status(400).json({
        success: false,
        message: 'Provide a course, a title up to 160 characters, and a description up to 4,000 characters'
      });
    }
    if (!dueAt || dueAt <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Choose a future assignment deadline'
      });
    }

    const authorization = await getCourse(body.courseId, req.user);
    if (authorization.response) {
      return res.status(authorization.response.status).json({
        success: false,
        message: authorization.response.message
      });
    }

    const { data: assignment, error } = await getSupabase()
      .from('assignments')
      .insert({
        course_id: body.courseId,
        created_by: req.user._id,
        title,
        description,
        due_at: dueAt.toISOString()
      })
      .select(ASSIGNMENT_SELECT)
      .single();

    if (error) throw error;
    await notifyNewAssignment(assignment, authorization.course);

    res.status(201).json({
      success: true,
      message: 'Assignment deadline scheduled',
      assignment: mapAssignment(assignment)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
