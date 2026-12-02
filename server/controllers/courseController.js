const { getSupabase } = require('../config/database');
const { mapCourse } = require('../utils/records');
const { notifyCourseScheduled } = require('../utils/notifications');

const COURSE_SELECT = '*,teacher:users!courses_teacher_id_fkey(id,full_name,email,phone)';
const TEACHER_COURSE_SELECT = `${COURSE_SELECT},students:enrollments!enrollments_course_id_fkey(id,status,enrollment_date,student:users!enrollments_student_id_fkey(id,full_name,email))`;
const SORT_COLUMNS = {
  courseCode: 'course_code',
  courseName: 'course_name',
  credits: 'credits',
  semester: 'semester',
  createdAt: 'created_at'
};

const safeSearch = (value) => String(value).replace(/[,%()\\"]/g, '').trim();
const CLASS_SCHEDULE_FIELDS = [
  'classDays',
  'classStartDate',
  'classEndDate',
  'classStartTime',
  'classEndTime'
];

const parseClassSchedule = (schedule) => {
  const inputDays = schedule.classDays === undefined ? [] : schedule.classDays;
  if (!Array.isArray(inputDays)) {
    return { error: 'Choose valid, unique weekdays for the class schedule' };
  }
  const days = [...inputDays];
  if (days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
    || new Set(days).size !== days.length) {
    return { error: 'Choose valid, unique weekdays for the class schedule' };
  }
  days.sort((a, b) => a - b);

  const startDate = schedule.classStartDate || null;
  const endDate = schedule.classEndDate || null;
  const startTime = schedule.classStartTime || null;
  const endTime = schedule.classEndTime || null;

  if (!days.length) {
    return {
      value: {
        class_days: [],
        class_start_date: null,
        class_end_date: null,
        class_start_time: null,
        class_end_time: null
      }
    };
  }

  const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  const validTime = (value) => typeof value === 'string'
    && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);

  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate
    || !validTime(startTime) || !validTime(endTime) || startTime >= endTime) {
    return { error: 'Choose weekdays, a valid date range, and a valid start and end time' };
  }

  return {
    value: {
      class_days: days,
      class_start_date: startDate,
      class_end_date: endDate,
      class_start_time: startTime,
      class_end_time: endTime
    }
  };
};

const hasClassScheduleFields = (body) => CLASS_SCHEDULE_FIELDS.some(
  (field) => Object.prototype.hasOwnProperty.call(body, field)
);

const findAssignableTeacher = async (supabase, teacherId) => {
  if (typeof teacherId !== 'string' || !teacherId.trim()) return null;

  const { data: teacher, error } = await supabase
    .from('users')
    .select('id,role,is_active')
    .eq('id', teacherId)
    .maybeSingle();

  if (error) throw error;
  return teacher?.role === 'teacher' && teacher.is_active ? teacher : null;
};

const scheduleChanged = (existingCourse, schedule) => (
  JSON.stringify(existingCourse.class_days || []) !== JSON.stringify(schedule.class_days)
  || existingCourse.class_start_date !== schedule.class_start_date
  || existingCourse.class_end_date !== schedule.class_end_date
  || (existingCourse.class_start_time || '').slice(0, 5) !== schedule.class_start_time
  || (existingCourse.class_end_time || '').slice(0, 5) !== schedule.class_end_time
);

const pagination = (query) => {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.min(parsedLimit, 100)
    : 10;

  return { page, limit, from: (page - 1) * limit };
};

exports.getCourses = async (req, res) => {
  try {
    const { search, teacher_id, sort } = req.query;
    const { page, limit, from } = pagination(req.query);
    const supabase = getSupabase();
    let semester = req.query.semester;

    if (req.user.role === 'student') {
      const { data: profile, error: profileError } = await supabase
        .from('student_profiles')
        .select('semester')
        .eq('user_id', req.user._id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile?.semester) {
        return res.status(200).json({
          success: true,
          count: 0,
          total: 0,
          page,
          pages: 0,
          courses: []
        });
      }
      semester = String(profile.semester);
    }

    const isTeacher = req.user.role === 'teacher';
    let query = supabase
      .from('courses')
      .select(isTeacher ? TEACHER_COURSE_SELECT : COURSE_SELECT, { count: 'exact' })
      .eq('is_active', true);

    if (search) {
      const term = safeSearch(search);
      if (term) {
        query = query.or(`course_name.ilike.%${term}%,course_code.ilike.%${term}%`);
      }
    }

    if (semester) {
      const semesterNumber = Number.parseInt(semester, 10);
      if (!Number.isInteger(semesterNumber)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid semester'
        });
      }
      query = query.eq('semester', semesterNumber);
    }

    if (isTeacher) {
      query = query.eq('teacher_id', req.user._id);
    } else if (teacher_id) {
      query = query.eq('teacher_id', teacher_id);
    }

    if (sort) {
      const descending = sort.startsWith('-');
      const key = descending ? sort.slice(1) : sort;
      const column = SORT_COLUMNS[key];
      if (!column) {
        return res.status(400).json({
          success: false,
          message: 'Invalid sort field'
        });
      }
      query = query.order(column, { ascending: !descending });
    }

    const { data: courses, count, error } = await query.range(from, from + limit - 1);
    if (error) {
      throw error;
    }

    const total = count || 0;
    res.status(200).json({
      success: true,
      count: courses.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      courses: courses.map((course) => ({
        ...mapCourse(course),
        ...(isTeacher ? {
          students: (course.students || []).map((enrollment) => ({
            _id: enrollment.student.id,
            fullName: enrollment.student.full_name,
            email: enrollment.student.email,
            status: enrollment.status,
            enrollmentDate: enrollment.enrollment_date
          }))
        } : {})
      }))
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getCourseById = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: course, error } = await supabase
      .from('courses')
      .select(COURSE_SELECT)
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found'
      });
    }
    if (req.user.role === 'student') {
      const { data: profile, error: profileError } = await supabase
        .from('student_profiles')
        .select('semester')
        .eq('user_id', req.user._id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile?.semester || course.semester !== profile.semester) {
        return res.status(403).json({
          success: false,
          message: 'This course is outside your assigned semester'
        });
      }
    }

    res.status(200).json({
      success: true,
      course: mapCourse(course)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.createCourse = async (req, res) => {
  try {
    const body = req.body || {};
    const { courseCode, courseName, description, credits, semester, schedule, capacity } = body;

    if (!courseCode || !courseName || !description || !credits || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields'
      });
    }

    const supabase = getSupabase();
    let teacherId = req.user._id;
    if (req.user.role === 'admin') {
      if (schedule || hasClassScheduleFields(body)) {
        return res.status(403).json({
          success: false,
          message: 'Only the assigned teacher can schedule course meetings'
        });
      }
      const teacher = await findAssignableTeacher(supabase, body.teacherId);
      if (!teacher) {
        return res.status(400).json({
          success: false,
          message: 'Select an active teacher for this course'
        });
      }
      teacherId = teacher.id;
    } else if (body.teacherId !== undefined) {
      return res.status(403).json({
        success: false,
        message: 'Teachers can only create courses assigned to themselves'
      });
    }

    const classSchedule = parseClassSchedule(body);
    if (classSchedule.error) {
      return res.status(400).json({ success: false, message: classSchedule.error });
    }

    const { data: course, error } = await supabase
      .from('courses')
      .insert({
        course_code: courseCode.toUpperCase(),
        course_name: courseName,
        description,
        credits: Number(credits),
        semester: Number(semester),
        schedule: schedule || '',
        ...classSchedule.value,
        capacity: capacity ? Number(capacity) : 50,
        teacher_id: teacherId
      })
      .select(COURSE_SELECT)
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({
          success: false,
          message: 'Course code already exists'
        });
      }
      if (error.code === '23514' || error.code === '22P02') {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }
      throw error;
    }

    res.status(201).json({
      success: true,
      message: 'Course created successfully',
      course: mapCourse(course)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.updateCourse = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: existingCourse, error: findError } = await supabase
      .from('courses')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) {
      throw findError;
    }
    if (!existingCourse) {
      return res.status(404).json({
        success: false,
        message: 'Course not found'
      });
    }

    if (req.user.role === 'teacher' && existingCourse.teacher_id !== req.user._id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this course'
      });
    }

    const body = req.body || {};
    const { courseName, description, credits, schedule, capacity } = body;
    const updates = {};
    if (req.user.role === 'admin' && (schedule !== undefined || hasClassScheduleFields(body))) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned teacher can schedule course meetings'
      });
    }
    if (req.user.role === 'teacher' && body.teacherId !== undefined) {
      return res.status(403).json({
        success: false,
        message: 'Teachers cannot reassign a course to another teacher'
      });
    }

    if (courseName !== undefined) updates.course_name = courseName;
    if (description !== undefined) updates.description = description;
    if (credits !== undefined) updates.credits = Number(credits);
    if (schedule !== undefined) updates.schedule = schedule;
    if (capacity !== undefined) updates.capacity = Number(capacity);

    if (req.user.role === 'admin' && body.teacherId !== undefined) {
      const teacher = await findAssignableTeacher(supabase, body.teacherId);
      if (!teacher) {
        return res.status(400).json({
          success: false,
          message: 'Select an active teacher for this course'
        });
      }
      updates.teacher_id = teacher.id;
    }

    let updatedClassSchedule = null;
    if (hasClassScheduleFields(body)) {
      const classSchedule = parseClassSchedule({
        classDays: body.classDays ?? existingCourse.class_days ?? [],
        classStartDate: body.classStartDate ?? existingCourse.class_start_date,
        classEndDate: body.classEndDate ?? existingCourse.class_end_date,
        classStartTime: body.classStartTime ?? existingCourse.class_start_time,
        classEndTime: body.classEndTime ?? existingCourse.class_end_time
      });
      if (classSchedule.error) {
        return res.status(400).json({ success: false, message: classSchedule.error });
      }
      updatedClassSchedule = classSchedule.value;
      Object.assign(updates, updatedClassSchedule);
    }

    if (!Object.keys(updates).length) {
      return res.status(200).json({
        success: true,
        message: 'Course updated successfully',
        course: mapCourse(existingCourse)
      });
    }

    const { data: course, error } = await supabase
      .from('courses')
      .update(updates)
      .eq('id', req.params.id)
      .select(COURSE_SELECT)
      .single();

    if (error) {
      if (error.code === '23514' || error.code === '22P02') {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }
      throw error;
    }

    if (updatedClassSchedule && scheduleChanged(existingCourse, updatedClassSchedule)
      && updatedClassSchedule.class_days.length) {
      await notifyCourseScheduled(course);
    }

    res.status(200).json({
      success: true,
      message: 'Course updated successfully',
      course: mapCourse(course)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.deleteCourse = async (req, res) => {
  try {
    const { data: course, error } = await getSupabase()
      .from('courses')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Course deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
