const { getSupabase } = require('../config/database');
const { mapEnrollment } = require('../utils/records');
const { notifyCourseScheduleToUser } = require('../utils/notifications');

const COURSE_ENROLLMENT_SELECT = '*,course:courses!enrollments_course_id_fkey(id,course_code,course_name,credits,description,semester,class_days,class_start_date,class_end_date,class_start_time,class_end_time)';
const COURSE_GRADE_SELECT = '*,course:courses!enrollments_course_id_fkey(id,course_code,course_name,credits,description,teacher_id,semester,schedule,class_days,class_start_date,class_end_date,class_start_time,class_end_time,capacity,current_enrollment,total_enrolled,is_active,created_at,updated_at,teacher:users!courses_teacher_id_fkey(id,full_name,email,phone))';

exports.getEnrollments = async (req, res) => {
  try {
    const { data: enrollments, error } = await getSupabase()
      .from('enrollments')
      .select(COURSE_ENROLLMENT_SELECT)
      .eq('student_id', req.user._id)
      .order('enrollment_date', { ascending: false });

    if (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments: enrollments.map(mapEnrollment)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getTeacherRosters = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: courses, error: courseError } = await supabase
      .from('courses')
      .select('id,course_code')
      .eq('teacher_id', req.user._id)
      .order('course_code');

    if (courseError) throw courseError;
    if (!courses.length) {
      return res.status(200).json({ success: true, rosters: [] });
    }

    const courseIds = courses.map((course) => course.id);
    const { data: enrollments, error: enrollmentError } = await supabase
      .from('enrollments')
      .select('id,course_id,enrollment_date,status,student:users!enrollments_student_id_fkey(id,full_name,email)')
      .in('course_id', courseIds)
      .order('enrollment_date', { ascending: true });

    if (enrollmentError) throw enrollmentError;

    const enrollmentsByCourse = new Map();
    for (const enrollment of enrollments) {
      const roster = enrollmentsByCourse.get(enrollment.course_id) || [];
      roster.push({
        _id: enrollment.id,
        fullName: enrollment.student.full_name,
        email: enrollment.student.email,
        status: enrollment.status,
        enrollmentDate: enrollment.enrollment_date
      });
      enrollmentsByCourse.set(enrollment.course_id, roster);
    }

    res.status(200).json({
      success: true,
      rosters: courses.map((course) => ({
        courseId: course.id,
        courseCode: course.course_code,
        students: enrollmentsByCourse.get(course.id) || []
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.enrollCourse = async (req, res) => {
  try {
    const { courseId } = req.body;

    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide course ID'
      });
    }

    const supabase = getSupabase();
    const [courseResult, profileResult] = await Promise.all([
      supabase.from('courses').select('semester,is_active').eq('id', courseId).maybeSingle(),
      supabase.from('student_profiles').select('semester').eq('user_id', req.user._id).maybeSingle()
    ]);

    if (courseResult.error) throw courseResult.error;
    if (profileResult.error) throw profileResult.error;
    if (!profileResult.data?.semester) {
      return res.status(403).json({
        success: false,
        message: 'An administrator must assign your semester before you can enroll'
      });
    }
    if (!courseResult.data?.is_active || courseResult.data.semester !== profileResult.data.semester) {
      return res.status(403).json({
        success: false,
        message: 'You can only enroll in courses from your assigned semester'
      });
    }

    const { data: result, error } = await supabase.rpc('enroll_course', {
      p_student_id: req.user._id,
      p_course_id: courseId
    });

    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({
          success: false,
          message: 'Already enrolled in this course'
        });
      }
      if (error.code === 'P0002') {
        return res.status(404).json({
          success: false,
          message: 'Course not found'
        });
      }
      if (error.code === 'P0001') {
        return res.status(400).json({
          success: false,
          message: 'Course is at full capacity'
        });
      }
      if (error.code === 'P0003') {
        return res.status(403).json({
          success: false,
          message: 'You can only enroll in courses from your assigned semester'
        });
      }
      throw error;
    }

    const enrollment = Array.isArray(result) ? result[0] : result;
    if (!enrollment) {
      throw new Error('Enrollment was not returned by the database');
    }

    const { data: populatedEnrollment, error: populateError } = await supabase
      .from('enrollments')
      .select(COURSE_ENROLLMENT_SELECT)
      .eq('id', enrollment.id)
      .single();

    if (populateError) {
      throw populateError;
    }

    if (populatedEnrollment.course?.class_days?.length) {
      await notifyCourseScheduleToUser(populatedEnrollment.course, req.user._id);
    }

    res.status(201).json({
      success: true,
      message: 'Enrolled successfully',
      enrollment: mapEnrollment(populatedEnrollment)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.unenrollCourse = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: enrollment, error: findError } = await supabase
      .from('enrollments')
      .select('id,student_id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) {
      throw findError;
    }
    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment not found'
      });
    }

    if (enrollment.student_id !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to unenroll'
      });
    }

    const { error } = await supabase
      .from('enrollments')
      .delete()
      .eq('id', req.params.id);

    if (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      message: 'Unenrolled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.assignGrade = async (req, res) => {
  try {
    const { grade } = req.body;

    if (!grade) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a grade'
      });
    }

    const supabase = getSupabase();
    const { data: enrollment, error: findError } = await supabase
      .from('enrollments')
      .select(COURSE_GRADE_SELECT)
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) {
      throw findError;
    }
    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment not found'
      });
    }

    if (enrollment.course.teacher_id !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to assign grades'
      });
    }

    const { data: updatedEnrollment, error } = await supabase
      .from('enrollments')
      .update({ grade, status: 'completed' })
      .eq('id', req.params.id)
      .select(COURSE_GRADE_SELECT)
      .single();

    if (error) {
      if (error.code === '23514') {
        return res.status(400).json({
          success: false,
          message: 'Invalid grade'
        });
      }
      throw error;
    }

    res.status(200).json({
      success: true,
      message: 'Grade assigned successfully',
      enrollment: mapEnrollment(updatedEnrollment)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
