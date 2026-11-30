const publicUser = (user) => ({
  _id: user.id,
  email: user.email,
  fullName: user.full_name,
  role: user.role,
  phone: user.phone,
  avatar: user.avatar,
  bio: user.bio,
  createdAt: user.created_at
});

const mapTeacher = (teacher) => ({
  _id: teacher.id,
  fullName: teacher.full_name,
  email: teacher.email,
  phone: teacher.phone
});

const mapCourse = (course) => {
  if (!course) {
    return null;
  }

  return {
    _id: course.id,
    courseCode: course.course_code,
    courseName: course.course_name,
    description: course.description,
    credits: course.credits,
    teacherId: course.teacher ? mapTeacher(course.teacher) : course.teacher_id,
    semester: course.semester,
    schedule: course.schedule,
    classDays: course.class_days || [],
    classStartDate: course.class_start_date,
    classEndDate: course.class_end_date,
    classStartTime: course.class_start_time,
    classEndTime: course.class_end_time,
    capacity: course.capacity,
    currentEnrollment: course.current_enrollment,
    totalEnrolled: course.total_enrolled,
    isActive: course.is_active,
    createdAt: course.created_at,
    updatedAt: course.updated_at
  };
};

const mapEnrollment = (enrollment) => ({
  _id: enrollment.id,
  studentId: enrollment.student_id,
  courseId: enrollment.course ? mapCourse(enrollment.course) : enrollment.course_id,
  enrollmentDate: enrollment.enrollment_date,
  status: enrollment.status,
  grade: enrollment.grade,
  gradePoints: enrollment.grade_points,
  createdAt: enrollment.created_at,
  updatedAt: enrollment.updated_at
});

module.exports = { publicUser, mapCourse, mapEnrollment };
