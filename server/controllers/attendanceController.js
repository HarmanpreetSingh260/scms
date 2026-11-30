const bcrypt = require('bcryptjs');
const { getSupabase } = require('../config/database');

const SESSION_SELECT = 'id,course_id,teacher_id,title,session_date,expires_at,is_open,closed_at,created_at,course:courses!attendance_sessions_course_id_fkey(id,course_code,course_name)';
const SESSION_SECRET_SELECT = `${SESSION_SELECT},password_hash`;
const VALID_SESSION_LENGTHS = [15, 30, 60, 90, 120];

const mapSession = (session, record = null, counts = {}) => ({
  _id: session.id,
  courseId: session.course_id,
  course: session.course ? {
    _id: session.course.id,
    courseCode: session.course.course_code,
    courseName: session.course.course_name
  } : null,
  title: session.title,
  sessionDate: session.session_date,
  expiresAt: session.expires_at,
  isOpen: session.is_open,
  closedAt: session.closed_at,
  attendanceStatus: record?.status || null,
  checkedInAt: record?.checked_in_at || null,
  presentCount: counts.present || 0,
  absentCount: counts.absent || 0
});

const findSession = async (sessionId) => {
  const { data: session, error } = await getSupabase()
    .from('attendance_sessions')
    .select(SESSION_SECRET_SELECT)
    .eq('id', sessionId)
    .maybeSingle();

  if (error) throw error;
  return session;
};

exports.getSessions = async (req, res) => {
  try {
    const supabase = getSupabase();
    let query = supabase
      .from('attendance_sessions')
      .select(SESSION_SELECT)
      .order('session_date', { ascending: false })
      .limit(100);

    if (req.user.role === 'teacher') {
      query = query.eq('teacher_id', req.user._id);
    } else if (req.user.role === 'student') {
      const { data: enrollments, error: enrollmentError } = await supabase
        .from('enrollments')
        .select('course_id')
        .eq('student_id', req.user._id);

      if (enrollmentError) throw enrollmentError;
      const courseIds = [...new Set(enrollments.map((item) => item.course_id))];
      if (!courseIds.length) {
        return res.status(200).json({ success: true, sessions: [] });
      }
      query = query.in('course_id', courseIds);
    }

    const { data: sessions, error } = await query;
    if (error) throw error;
    if (!sessions.length) {
      return res.status(200).json({ success: true, sessions: [] });
    }

    const sessionIds = sessions.map((session) => session.id);
    if (req.user.role === 'student') {
      const { data: records, error: recordsError } = await supabase
        .from('attendance_records')
        .select('session_id,status,checked_in_at')
        .eq('student_id', req.user._id)
        .in('session_id', sessionIds);

      if (recordsError) throw recordsError;
      const recordBySession = new Map(records.map((record) => [record.session_id, record]));
      return res.status(200).json({
        success: true,
        sessions: sessions.map((session) => mapSession(session, recordBySession.get(session.id)))
      });
    }

    const { data: records, error: recordsError } = await supabase
      .from('attendance_records')
      .select('session_id,status')
      .in('session_id', sessionIds);
    if (recordsError) throw recordsError;

    const countsBySession = new Map();
    for (const record of records) {
      const counts = countsBySession.get(record.session_id) || { present: 0, absent: 0 };
      if (record.status === 'present') counts.present += 1;
      if (record.status === 'absent') counts.absent += 1;
      countsBySession.set(record.session_id, counts);
    }

    res.status(200).json({
      success: true,
      sessions: sessions.map((session) => mapSession(
        session,
        null,
        countsBySession.get(session.id)
      ))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createSession = async (req, res) => {
  try {
    const { courseId, title, attendancePassword, durationMinutes = 60 } = req.body || {};
    const duration = Number(durationMinutes);

    if (typeof courseId !== 'string' || !courseId) {
      return res.status(400).json({ success: false, message: 'Select a course for this session' });
    }
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) {
      return res.status(400).json({ success: false, message: 'Enter a session title of 1–120 characters' });
    }
    if (
      typeof attendancePassword !== 'string' ||
      attendancePassword.trim().length < 4 ||
      attendancePassword.trim().length > 64
    ) {
      return res.status(400).json({ success: false, message: 'Attendance password must be 4–64 characters' });
    }
    if (!VALID_SESSION_LENGTHS.includes(duration)) {
      return res.status(400).json({ success: false, message: 'Choose a valid attendance window' });
    }

    const supabase = getSupabase();
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id,teacher_id,course_code,course_name')
      .eq('id', courseId)
      .maybeSingle();

    if (courseError) throw courseError;
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }
    if (course.teacher_id !== req.user._id) {
      return res.status(403).json({ success: false, message: 'You can only take attendance for your own courses' });
    }

    const passwordHash = await bcrypt.hash(attendancePassword.trim(), 12);
    const expiresAt = new Date(Date.now() + duration * 60 * 1000).toISOString();
    const { data: session, error } = await supabase
      .from('attendance_sessions')
      .insert({
        course_id: course.id,
        teacher_id: req.user._id,
        title: title.trim(),
        expires_at: expiresAt,
        password_hash: passwordHash
      })
      .select(SESSION_SELECT)
      .single();

    if (error) throw error;

    res.status(201).json({
      success: true,
      message: 'Attendance session opened',
      session: mapSession(session)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.checkIn = async (req, res) => {
  try {
    const { attendancePassword } = req.body || {};
    if (typeof attendancePassword !== 'string' || !attendancePassword.trim()) {
      return res.status(400).json({ success: false, message: 'Enter the class attendance password' });
    }

    const session = await findSession(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Attendance session not found' });
    }
    if (!session.is_open || new Date(session.expires_at).getTime() <= Date.now()) {
      return res.status(410).json({ success: false, message: 'This attendance session is closed or expired' });
    }

    const supabase = getSupabase();
    const { data: enrollment, error: enrollmentError } = await supabase
      .from('enrollments')
      .select('id')
      .eq('course_id', session.course_id)
      .eq('student_id', req.user._id)
      .eq('status', 'active')
      .maybeSingle();

    if (enrollmentError) throw enrollmentError;
    if (!enrollment) {
      return res.status(403).json({ success: false, message: 'You must be actively enrolled in this course to check in' });
    }

    const passwordMatches = await bcrypt.compare(attendancePassword.trim(), session.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ success: false, message: 'The attendance password is incorrect' });
    }

    const { data: record, error } = await supabase.rpc('mark_attendance_present', {
      p_session_id: session.id,
      p_student_id: req.user._id
    });

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({ success: false, message: 'Attendance has already been submitted for this class' });
      }
      if (error.code === 'P0001') {
        return res.status(410).json({ success: false, message: 'This attendance session is closed or expired' });
      }
      if (error.code === 'P0002') {
        return res.status(403).json({ success: false, message: 'You must be actively enrolled in this course to check in' });
      }
      throw error;
    }

    res.status(201).json({
      success: true,
      message: 'Attendance submitted successfully',
      record: Array.isArray(record) ? record[0] : record
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSessionRecords = async (req, res) => {
  try {
    const supabase = getSupabase();
    const session = await findSession(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Attendance session not found' });
    }
    if (req.user.role !== 'admin' && session.teacher_id !== req.user._id) {
      return res.status(403).json({ success: false, message: 'You can only view attendance for your own courses' });
    }

    const [{ data: enrollments, error: enrollmentError }, { data: records, error: recordsError }] = await Promise.all([
      supabase
        .from('enrollments')
        .select('student_id,student:users!enrollments_student_id_fkey(id,email,full_name,avatar)')
        .eq('course_id', session.course_id)
        .eq('status', 'active'),
      supabase
        .from('attendance_records')
        .select('student_id,status,checked_in_at')
        .eq('session_id', session.id)
    ]);

    if (enrollmentError) throw enrollmentError;
    if (recordsError) throw recordsError;

    const recordByStudent = new Map(records.map((record) => [record.student_id, record]));
    const students = enrollments.map((enrollment) => {
      const record = recordByStudent.get(enrollment.student_id);
      return {
        _id: enrollment.student.id,
        fullName: enrollment.student.full_name,
        email: enrollment.student.email,
        avatar: enrollment.student.avatar,
        status: record?.status || 'not_marked',
        checkedInAt: record?.checked_in_at || null
      };
    });

    res.status(200).json({
      success: true,
      session: mapSession(session, null, {
        present: students.filter((student) => student.status === 'present').length,
        absent: students.filter((student) => student.status === 'absent').length
      }),
      students
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.closeSession = async (req, res) => {
  try {
    const session = await findSession(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Attendance session not found' });
    }
    if (session.teacher_id !== req.user._id) {
      return res.status(403).json({ success: false, message: 'You can only close your own attendance sessions' });
    }

    const { error } = await getSupabase().rpc('close_attendance_session', {
      p_session_id: session.id,
      p_teacher_id: req.user._id
    });

    if (error) {
      if (error.code === '42501') {
        return res.status(403).json({ success: false, message: 'You can only close your own attendance sessions' });
      }
      if (error.code === 'P0002') {
        return res.status(404).json({ success: false, message: 'Attendance session not found' });
      }
      throw error;
    }

    res.status(200).json({ success: true, message: 'Attendance session closed and roster finalized' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
