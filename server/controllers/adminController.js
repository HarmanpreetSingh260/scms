const { getSupabase } = require('../config/database');
const { publicUser } = require('../utils/records');
const { notifyCourseScheduleToUser } = require('../utils/notifications');

const safeSearch = (value) => String(value).replace(/[,%()\\"]/g, '').trim();

const pagination = (query) => {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.min(parsedLimit, 100)
    : 10;

  return { page, limit, from: (page - 1) * limit };
};

const fetchAllRows = async (createQuery) => {
  const rows = [];
  const pageSize = 1000;

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await createQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
};

exports.getAcademicOverview = async (req, res) => {
  try {
    const supabase = getSupabase();
    const [
      students,
      studentProfiles,
      teachers,
      teacherProfiles,
      courses,
      enrollments,
      events,
      assignments
    ] = await Promise.all([
      fetchAllRows(() => supabase.from('users')
        .select('id,email,full_name,phone,bio,date_of_birth,college_name,urn,created_at,is_active')
        .eq('role', 'student').order('full_name')),
      fetchAllRows(() => supabase.from('student_profiles')
        .select('user_id,enrollment_year,semester,gpa,total_credits').order('user_id')),
      fetchAllRows(() => supabase.from('users')
        .select('id,email,full_name,phone,bio,created_at,is_active')
        .eq('role', 'teacher').order('full_name')),
      fetchAllRows(() => supabase.from('teacher_profiles')
        .select('user_id,department,qualifications,experience').order('user_id')),
      fetchAllRows(() => supabase.from('courses')
        .select('id,course_code,course_name,semester,teacher_id,is_active,capacity,current_enrollment,teacher:users!courses_teacher_id_fkey(id,full_name,email,role)')
        .order('course_code')),
      fetchAllRows(() => supabase.from('enrollments')
        .select('id,student_id,course_id,enrollment_date,status,grade,grade_points')
        .order('enrollment_date', { ascending: false })),
      fetchAllRows(() => supabase.from('course_events')
        .select('id,course_id,title,description,event_type,starts_at,ends_at,created_at')
        .order('starts_at', { ascending: false })),
      fetchAllRows(() => supabase.from('assignments')
        .select('id,course_id,title,description,due_at,created_at')
        .order('due_at', { ascending: false }))
    ]);

    const studentProfilesById = new Map(studentProfiles.map((profile) => [profile.user_id, profile]));
    const teacherProfilesById = new Map(teacherProfiles.map((profile) => [profile.user_id, profile]));
    const coursesById = new Map(courses.map((course) => [course.id, course]));
    const studentsById = new Map(students.map((student) => [student.id, student]));

    const mapPerson = (person, profile = {}) => ({
      _id: person.id,
      fullName: person.full_name,
      email: person.email,
      phone: person.phone,
      bio: person.bio,
      dateOfBirth: person.date_of_birth,
      isActive: person.is_active,
      createdAt: person.created_at,
      ...profile
    });

    const academicStudents = students.map((student) => {
      const profile = studentProfilesById.get(student.id) || {};
      return mapPerson(student, {
        enrollmentYear: profile.enrollment_year,
        semester: profile.semester,
        gpa: profile.gpa,
        totalCredits: profile.total_credits,
        collegeName: student.college_name,
        urn: student.urn
      });
    });

    const academicTeachers = teachers.map((teacher) => {
      const profile = teacherProfilesById.get(teacher.id) || {};
      return mapPerson(teacher, {
        department: profile.department,
        qualifications: profile.qualifications,
        experience: profile.experience
      });
    });

    const academicCourses = courses.map((course) => ({
      _id: course.id,
      courseCode: course.course_code,
      courseName: course.course_name,
      semester: course.semester,
      isActive: course.is_active,
      capacity: course.capacity,
      currentEnrollment: course.current_enrollment,
      teacher: course.teacher ? {
        _id: course.teacher.id,
        fullName: course.teacher.full_name,
        email: course.teacher.email,
        role: course.teacher.role
      } : null
    }));

    const allocations = enrollments.map((enrollment) => {
      const student = studentsById.get(enrollment.student_id);
      const course = coursesById.get(enrollment.course_id);
      return {
        _id: enrollment.id,
        enrollmentDate: enrollment.enrollment_date,
        status: enrollment.status,
        grade: enrollment.grade,
        gradePoints: enrollment.grade_points,
        student: student ? {
          _id: student.id,
          fullName: student.full_name,
          email: student.email,
          phone: student.phone
        } : null,
        course: course ? {
          _id: course.id,
          courseCode: course.course_code,
          courseName: course.course_name,
          semester: course.semester,
          teacher: course.teacher ? {
            _id: course.teacher.id,
            fullName: course.teacher.full_name,
            email: course.teacher.email,
            role: course.teacher.role
          } : null
        } : null
      };
    });

    const mapScheduledItem = (item, kind) => {
      const course = coursesById.get(item.course_id);
      return {
        _id: item.id,
        title: item.title,
        description: item.description,
        kind,
        eventType: item.event_type || null,
        startsAt: item.starts_at || null,
        endsAt: item.ends_at || null,
        dueAt: item.due_at || null,
        course: course ? {
          courseCode: course.course_code,
          courseName: course.course_name,
          semester: course.semester
        } : null
      };
    };

    res.status(200).json({
      success: true,
      academicOverview: {
        students: academicStudents,
        teachers: academicTeachers,
        courses: academicCourses,
        allocations,
        results: allocations.filter((allocation) => allocation.grade),
        events: [
          ...events.map((event) => mapScheduledItem(event, 'event')),
          ...assignments.map((assignment) => mapScheduledItem(assignment, 'assignment'))
        ].sort((a, b) => new Date(b.startsAt || b.dueAt) - new Date(a.startsAt || a.dueAt))
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getUserDetails = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id,email,full_name,role,phone,avatar,bio,date_of_birth,college_name,urn,created_at,is_active')
      .eq('id', req.params.id)
      .maybeSingle();

    if (userError) throw userError;
    if (!user || !['student', 'teacher'].includes(user.role)) {
      return res.status(404).json({ success: false, message: 'Student or teacher not found' });
    }

    const [availableCourses, profileResult] = await Promise.all([
      fetchAllRows(() => supabase.from('courses')
        .select('id,course_code,course_name,semester,teacher_id,is_active,capacity,current_enrollment,teacher:users!courses_teacher_id_fkey(id,full_name,email)')
        .eq('is_active', true)
        .order('course_code')),
      user.role === 'student'
        ? supabase.from('student_profiles')
          .select('enrollment_year,semester,gpa,total_credits')
          .eq('user_id', user.id)
          .maybeSingle()
        : supabase.from('teacher_profiles')
          .select('department,qualifications,experience')
          .eq('user_id', user.id)
          .maybeSingle()
    ]);

    if (profileResult.error) throw profileResult.error;

    const mapCourseSummary = (course) => ({
      _id: course.id,
      courseCode: course.course_code,
      courseName: course.course_name,
      semester: course.semester,
      isActive: course.is_active,
      capacity: course.capacity,
      currentEnrollment: course.current_enrollment,
      teacher: course.teacher ? {
        _id: course.teacher.id,
        fullName: course.teacher.full_name,
        email: course.teacher.email
      } : null
    });

    const mappedAvailableCourses = availableCourses.map(mapCourseSummary);
    const details = {
      user: {
        ...publicUser(user),
        dateOfBirth: user.date_of_birth || '',
        isActive: user.is_active
      },
      studentProfile: user.role === 'student' ? {
        ...(profileResult.data || {}),
        college_name: user.college_name,
        urn: user.urn
      } : null,
      teacherProfile: user.role === 'teacher' ? profileResult.data : null,
      availableCourses: mappedAvailableCourses,
      enrollments: [],
      courses: []
    };

    if (user.role === 'student') {
      const enrollments = await fetchAllRows(() => supabase
        .from('enrollments')
        .select('id,enrollment_date,status,grade,grade_points,course:courses!enrollments_course_id_fkey(id,course_code,course_name,semester,credits,class_days,class_start_date,class_end_date,class_start_time,class_end_time,teacher:users!courses_teacher_id_fkey(id,full_name,email,role))')
        .eq('student_id', user.id)
        .order('enrollment_date', { ascending: false }));
      details.enrollments = enrollments.map((enrollment) => ({
        _id: enrollment.id,
        enrollmentDate: enrollment.enrollment_date,
        status: enrollment.status,
        grade: enrollment.grade,
        gradePoints: enrollment.grade_points,
        course: enrollment.course ? {
          _id: enrollment.course.id,
          courseCode: enrollment.course.course_code,
          courseName: enrollment.course.course_name,
          semester: enrollment.course.semester,
          credits: enrollment.course.credits,
          classDays: enrollment.course.class_days || [],
          classStartDate: enrollment.course.class_start_date,
          classEndDate: enrollment.course.class_end_date,
          classStartTime: enrollment.course.class_start_time,
          classEndTime: enrollment.course.class_end_time,
          teacher: enrollment.course.teacher ? {
            _id: enrollment.course.teacher.id,
            fullName: enrollment.course.teacher.full_name,
            email: enrollment.course.teacher.email,
            role: enrollment.course.teacher.role
          } : null
        } : null
      }));
    } else {
      const courses = await fetchAllRows(() => supabase
        .from('courses')
        .select('id,course_code,course_name,description,credits,semester,is_active,capacity,current_enrollment,schedule,class_days,class_start_date,class_end_date,class_start_time,class_end_time')
        .eq('teacher_id', user.id)
        .order('course_code'));

      const courseIds = courses.map((course) => course.id);
      let enrollments = [];
      if (courseIds.length) {
        enrollments = await fetchAllRows(() => supabase
          .from('enrollments')
          .select('id,course_id,enrollment_date,status,grade,grade_points,student:users!enrollments_student_id_fkey(id,full_name,email,phone)')
          .in('course_id', courseIds)
          .order('enrollment_date', { ascending: false }));
      }

      const enrollmentsByCourse = enrollments.reduce((grouped, enrollment) => {
        grouped[enrollment.course_id] = [...(grouped[enrollment.course_id] || []), {
          _id: enrollment.id,
          enrollmentDate: enrollment.enrollment_date,
          status: enrollment.status,
          grade: enrollment.grade,
          gradePoints: enrollment.grade_points,
          student: enrollment.student ? {
            _id: enrollment.student.id,
            fullName: enrollment.student.full_name,
            email: enrollment.student.email,
            phone: enrollment.student.phone
          } : null
        }];
        return grouped;
      }, {});

      details.courses = courses.map((course) => ({
        ...mapCourseSummary(course),
        description: course.description,
        credits: course.credits,
        schedule: course.schedule,
        classDays: course.class_days || [],
        classStartDate: course.class_start_date,
        classEndDate: course.class_end_date,
        classStartTime: course.class_start_time,
        classEndTime: course.class_end_time,
        students: enrollmentsByCourse[course.id] || []
      }));
    }

    res.status(200).json({ success: true, details });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllStudents = async (req, res) => {
  try {
    const { search } = req.query;
    const { page, limit, from } = pagination(req.query);
    const supabase = getSupabase();

    let query = supabase
      .from('users')
      .select('id,email,full_name,role,phone,avatar,bio,created_at', { count: 'exact' })
      .eq('role', 'student');

    if (search) {
      const term = safeSearch(search);
      if (term) {
        query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
      }
    }

    const { data: students, count, error } = await query.range(from, from + limit - 1);
    if (error) {
      throw error;
    }

    const total = count || 0;
    res.status(200).json({
      success: true,
      count: students.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      students: students.map(publicUser)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getAllTeachers = async (req, res) => {
  try {
    const { data: teachers, error } = await getSupabase()
      .from('users')
      .select('id,email,full_name,role,phone,avatar,bio,created_at,is_active')
      .eq('role', 'teacher');

    if (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      count: teachers.length,
      teachers: teachers.map((teacher) => ({
        ...publicUser(teacher),
        isActive: teacher.is_active
      }))
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.assignStudentSemester = async (req, res) => {
  try {
    const semester = Number(req.body?.semester);
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      return res.status(400).json({ success: false, message: 'Select a valid semester' });
    }

    const supabase = getSupabase();
    const { data: student, error: studentError } = await supabase
      .from('users')
      .select('id,role,is_active')
      .eq('id', req.params.studentId)
      .maybeSingle();

    if (studentError) throw studentError;
    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    if (!student.is_active) {
      return res.status(400).json({ success: false, message: 'Cannot assign a semester to an inactive student account' });
    }

    const { error } = await supabase
      .from('student_profiles')
      .upsert({ user_id: student.id, semester }, { onConflict: 'user_id' });

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: `Student assigned to semester ${semester}`,
      semester
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStatistics = async (req, res) => {
  try {
    const supabase = getSupabase();
    const counts = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }).eq('role', 'student'),
      supabase.from('users').select('id', { count: 'exact', head: true }).eq('role', 'teacher'),
      supabase.from('courses').select('id', { count: 'exact', head: true }),
      supabase.from('enrollments').select('id', { count: 'exact', head: true }),
      supabase.from('courses').select('id', { count: 'exact', head: true }).eq('is_active', true)
    ]);

    const failedCount = counts.find((result) => result.error);
    if (failedCount) {
      throw failedCount.error;
    }

    const [students, teachers, courses, enrollments, activeCourses] = counts.map(
      (result) => result.count || 0
    );

    res.status(200).json({
      success: true,
      statistics: {
        totalStudents: students,
        totalTeachers: teachers,
        totalCourses: courses,
        totalEnrollments: enrollments,
        activeCourses,
        averageEnrollmentPerCourse: courses > 0
          ? (enrollments / courses).toFixed(2)
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.assignStudentToCourse = async (req, res) => {
  try {
    const { studentId, courseId } = req.body || {};
    const semester = Number(req.body?.semester);
    if (typeof studentId !== 'string' || typeof courseId !== 'string' || !studentId || !courseId) {
      return res.status(400).json({
        success: false,
        message: 'Select a student, semester, and course'
      });
    }
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      return res.status(400).json({ success: false, message: 'Select a valid semester' });
    }

    const supabase = getSupabase();
    const [studentResult, courseResult, profileResult] = await Promise.all([
      supabase.from('users').select('id,role,is_active').eq('id', studentId).maybeSingle(),
      supabase.from('courses')
        .select('id,semester,is_active,course_code,course_name,class_days,class_start_date,class_end_date,class_start_time,class_end_time')
        .eq('id', courseId).maybeSingle(),
      supabase.from('student_profiles').select('user_id,semester').eq('user_id', studentId).maybeSingle()
    ]);

    if (studentResult.error) throw studentResult.error;
    if (courseResult.error) throw courseResult.error;
    if (profileResult.error) throw profileResult.error;

    const student = studentResult.data;
    const course = courseResult.data;
    const profile = profileResult.data;
    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    if (!student.is_active) {
      return res.status(400).json({ success: false, message: 'Cannot assign courses to an inactive student account' });
    }
    if (!course || !course.is_active) {
      return res.status(404).json({ success: false, message: 'Active course not found' });
    }
    if (semester !== course.semester) {
      return res.status(400).json({
        success: false,
        message: `Select a course from semester ${semester}`
      });
    }
    if (!profile || profile.semester !== semester) {
      return res.status(400).json({
        success: false,
        message: 'Assign the student to this semester before assigning a course'
      });
    }

    const { data: enrollmentData, error } = await supabase.rpc('enroll_course', {
      p_student_id: student.id,
      p_course_id: course.id
    });

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({ success: false, message: 'Student is already assigned to this course' });
      }
      if (error.code === 'P0002') {
        return res.status(404).json({ success: false, message: 'Active course not found' });
      }
      if (error.code === 'P0001') {
        return res.status(400).json({ success: false, message: 'Course is at full capacity' });
      }
      if (error.code === 'P0003') {
        return res.status(400).json({
          success: false,
          message: 'Assign the student to this semester before assigning a course'
        });
      }
      throw error;
    }
    const enrollment = Array.isArray(enrollmentData) ? enrollmentData[0] : enrollmentData;
    if (!enrollment?.id) throw new Error('Course assignment was not returned by the database');

    if (course.class_days?.length) {
      await notifyCourseScheduleToUser(course, student.id);
    }

    res.status(201).json({
      success: true,
      message: 'Student assigned to course successfully',
      enrollmentId: enrollment.id
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.assignCourseToTeacher = async (req, res) => {
  try {
    const { teacherId, courseId } = req.params;
    const supabase = getSupabase();
    const [teacherResult, courseResult] = await Promise.all([
      supabase.from('users').select('id,role,is_active').eq('id', teacherId).maybeSingle(),
      supabase.from('courses').select('id,teacher_id,is_active').eq('id', courseId).maybeSingle()
    ]);

    if (teacherResult.error) throw teacherResult.error;
    if (courseResult.error) throw courseResult.error;

    const teacher = teacherResult.data;
    const course = courseResult.data;
    if (!teacher || teacher.role !== 'teacher') {
      return res.status(404).json({ success: false, message: 'Teacher not found' });
    }
    if (!teacher.is_active) {
      return res.status(400).json({ success: false, message: 'Cannot assign courses to an inactive teacher account' });
    }
    if (!course || !course.is_active) {
      return res.status(404).json({ success: false, message: 'Active course not found' });
    }
    if (course.teacher_id === teacher.id) {
      return res.status(200).json({ success: true, message: 'Course is already assigned to this teacher' });
    }

    const { error } = await supabase
      .from('courses')
      .update({ teacher_id: teacher.id })
      .eq('id', course.id);
    if (error) throw error;

    res.status(200).json({ success: true, message: 'Course assigned to teacher successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;

    if (!['student', 'teacher', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role'
      });
    }

    const roleUpdates = { role };
    if (role !== 'student') {
      roleUpdates.college_name = null;
      roleUpdates.urn = null;
    }

    const { data: user, error } = await getSupabase()
      .from('users')
      .update(roleUpdates)
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'User role updated successfully',
      user: publicUser(user)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: user, error: findError } = await supabase
      .from('users')
      .select('id,role')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) {
      throw findError;
    }
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.role === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete admin users'
      });
    }

    const { error } = await supabase.from('users').delete().eq('id', req.params.id);
    if (error) {
      if (error.code === '23503') {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete a user who is assigned to courses'
        });
      }
      throw error;
    }

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
