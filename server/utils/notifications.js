const { getSupabase } = require('../config/database');
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const courseScheduleMessage = (course) => {
  const days = (course.class_days || []).map((day) => WEEKDAYS[day]).join(', ');
  if (!days) return `The weekly class schedule for ${course.course_name} is available on your calendar.`;
  return `${course.course_code} - ${course.course_name}: ${days}, ${String(course.class_start_time).slice(0, 5)}-${String(course.class_end_time).slice(0, 5)}, ${course.class_start_date} to ${course.class_end_date}.`;
};

exports.cancelFutureNotifications = async ({ relatedType, relatedId, userId, exceptKeyPrefix }) => {
  let query = getSupabase()
    .from('notifications')
    .update({ is_cancelled: true })
    .eq('related_type', relatedType)
    .eq('related_id', String(relatedId))
    .eq('is_cancelled', false)
    .gt('scheduled_for', new Date().toISOString());

  if (userId) query = query.eq('user_id', userId);
  if (exceptKeyPrefix) query = query.not('notification_key', 'like', `${exceptKeyPrefix}%`);

  const { error } = await query;
  if (error) throw error;
};

const createForUsers = async ({
  userIds,
  relatedType,
  relatedId,
  version,
  notices
}) => {
  const uniqueUserIds = [...new Set(userIds)];
  if (!uniqueUserIds.length || !notices.length) return;

  const rows = uniqueUserIds.flatMap((userId) => notices.map((notice) => ({
    user_id: userId,
    notification_type: notice.type,
    title: notice.title,
    message: notice.message,
    href: notice.href || '/calendar',
    scheduled_for: notice.scheduledFor,
    related_type: relatedType,
    related_id: String(relatedId),
    notification_key: `${relatedType}:${relatedId}:${version}:${userId}:${notice.type}`,
    is_cancelled: false
  })));

  const { error } = await getSupabase()
    .from('notifications')
    .upsert(rows, { onConflict: 'notification_key', ignoreDuplicates: true });

  if (error) throw error;
};

const createForCourse = async (courseId, options) => {
  const { data: enrollments, error } = await getSupabase()
    .from('enrollments')
    .select('student_id')
    .eq('course_id', courseId)
    .eq('status', 'active');

  if (error) throw error;

  await createForUsers({
    ...options,
    userIds: enrollments.map((enrollment) => enrollment.student_id)
  });
};

const scheduleNotices = (startAt, immediate, reminder, due) => {
  const now = Date.now();
  const dueTime = new Date(startAt).getTime();
  const notices = [{
    ...immediate,
    scheduledFor: new Date(now).toISOString()
  }];
  const reminderTime = dueTime - 24 * 60 * 60 * 1000;

  if (reminderTime > now) {
    notices.push({ ...reminder, scheduledFor: new Date(reminderTime).toISOString() });
  }
  if (dueTime > now) {
    notices.push({ ...due, scheduledFor: new Date(dueTime).toISOString() });
  }

  return notices;
};

exports.notifyCourseScheduled = async (course, version = Date.now()) => {
  await createForCourse(course.id, {
    relatedType: 'course_schedule',
    relatedId: course.id,
    version,
    notices: [{
      type: 'course_scheduled',
      title: `Course scheduled: ${course.course_code}`,
      message: courseScheduleMessage(course),
      scheduledFor: new Date().toISOString()
    }]
  });
};

exports.notifyCourseScheduleToUser = async (course, userId) => {
  await createForUsers({
    userIds: [userId],
    relatedType: 'course_schedule',
    relatedId: course.id,
    version: `enrolled:${userId}`,
    notices: [{
      type: 'course_scheduled',
      title: `Course schedule: ${course.course_code}`,
      message: courseScheduleMessage(course),
      scheduledFor: new Date().toISOString()
    }]
  });
};

exports.notifyNewEvent = async (event, course) => {
  const title = `${event.event_type === 'exam' || event.event_type === 'practical' ? 'Exam' : 'Event'}: ${event.title}`;
  const message = `${course.course_code} — ${course.course_name}. Scheduled for ${event.starts_at}.`;
  await createForCourse(event.course_id, {
    relatedType: 'course_event',
    relatedId: event.id,
    version: event.starts_at,
    notices: scheduleNotices(event.starts_at, {
      type: 'event_published',
      title: `New ${title.toLowerCase()} scheduled`,
      message
    }, {
      type: 'event_reminder',
      title: `${title} starts in 24 hours`,
      message
    }, {
      type: 'event_start',
      title: `${title} starts now`,
      message
    })
  });
};

exports.notifyNewAssignment = async (assignment, course) => {
  const title = `Assignment: ${assignment.title}`;
  const message = `${course.course_code} — ${course.course_name}. Due ${assignment.due_at}.`;
  await createForCourse(assignment.course_id, {
    relatedType: 'assignment',
    relatedId: assignment.id,
    version: assignment.due_at,
    notices: scheduleNotices(assignment.due_at, {
      type: 'assignment_published',
      title: `New ${title.toLowerCase()}`,
      message
    }, {
      type: 'assignment_reminder',
      title: `${title} is due in 24 hours`,
      message
    }, {
      type: 'assignment_due',
      title: `${title} is due now`,
      message
    })
  });
};

exports.notifySemesterFee = async (fee) => {
  const supabase = getSupabase();
  const version = `${fee.due_at}:${fee.amount}`;
  await exports.cancelFutureNotifications({
    relatedType: 'semester_fee',
    relatedId: fee.semester,
    exceptKeyPrefix: `semester_fee:${fee.semester}:${version}:`
  });
  const { data: courses, error: courseError } = await supabase
    .from('courses')
    .select('id')
    .eq('semester', fee.semester)
    .eq('is_active', true);

  if (courseError) throw courseError;
  const courseIds = courses.map((course) => course.id);
  if (!courseIds.length) return;

  const { data: enrollments, error: enrollmentError } = await supabase
    .from('enrollments')
    .select('student_id')
    .in('course_id', courseIds)
    .eq('status', 'active');

  if (enrollmentError) throw enrollmentError;

  const now = Date.now();
  const dueTime = new Date(fee.due_at).getTime();
  const notices = [{
    type: 'fee_schedule',
    title: `Semester ${fee.semester} fee reminder`,
    message: `A fee amount of INR ${fee.amount} is due ${fee.due_at}.`,
    href: '/dashboard',
    scheduledFor: new Date(now).toISOString()
  }];
  const reminderTime = dueTime - 24 * 60 * 60 * 1000;

  if (reminderTime > now) {
    notices.push({
      type: 'fee_reminder',
      title: `Semester ${fee.semester} fee is due in 24 hours`,
      message: 'Review your fee status and complete payment through your institution.',
      href: '/dashboard',
      scheduledFor: new Date(reminderTime).toISOString()
    });
  }
  if (dueTime > now) {
    notices.push({
      type: 'fee_due',
      title: `Semester ${fee.semester} fee is due`,
      message: 'Review your fee status and complete payment through your institution.',
      href: '/dashboard',
      scheduledFor: fee.due_at
    });
  }

  await createForUsers({
    userIds: enrollments.map((enrollment) => enrollment.student_id),
    relatedType: 'semester_fee',
    relatedId: fee.semester,
    version,
    notices
  });
};

exports.notifyFeePaymentReviewed = async (payment) => {
  const isPaid = payment.status === 'paid';
  await createForUsers({
    userIds: [payment.student_id],
    relatedType: 'semester_fee',
    relatedId: payment.semester,
    version: `review:${payment.id}:${payment.status}`,
    notices: [{
      type: isPaid ? 'fee_paid' : 'fee_rejected',
      title: isPaid
        ? `Semester ${payment.semester} payment verified`
        : `Semester ${payment.semester} payment needs attention`,
      message: isPaid
        ? 'Your submitted fee payment reference was verified.'
        : 'Your submitted fee payment reference was not verified. Open fees to review and submit a new reference.',
      href: '/dashboard',
      scheduledFor: new Date().toISOString()
    }]
  });
};
