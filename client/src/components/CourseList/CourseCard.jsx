import React from 'react';
import Icon from '../Common/Icon';
import { formatCourseSchedule } from '../../utils/courseSchedule';

const CourseCard = ({
  course,
  isEnrolled,
  onEnroll,
  userRole,
  students = [],
  rostersLoading = false,
  onEdit,
  onDelete,
  busy
}) => {
  const capacity = Math.max(Number(course.capacity) || 0, 0);
  const enrolled = Math.max(Number(course.currentEnrollment) || 0, 0);
  const isAvailable = capacity > enrolled;
  const enrollmentPercentage = capacity ? Math.min((enrolled / capacity) * 100, 100) : 0;
  const canManage = userRole === 'teacher' || userRole === 'admin';
  const teacherName = typeof course.teacherId === 'object'
    ? course.teacherId?.fullName
    : null;

  return (
    <article className="course-card">
      <div className="course-card-top">
        <div>
          <span className="course-code">{course.courseCode}</span>
          <h2 className="course-name">{course.courseName}</h2>
        </div>
        <span className="badge badge-accent">Semester {course.semester}</span>
      </div>

      <div className="course-card-body">
        <p className="course-description">{course.description}</p>

        <div className="course-facts">
          <div>
            <span className="course-fact-label">Credits</span>
            <span className="course-fact-value">{course.credits}</span>
          </div>
          <div>
            <span className="course-fact-label">Instructor</span>
            <span className="course-fact-value">{teacherName || 'Faculty member'}</span>
          </div>
          <div>
            <span className="course-fact-label">Schedule</span>
            <span className="course-fact-value">{formatCourseSchedule(course)}</span>
          </div>
          <div>
            <span className="course-fact-label">Seats left</span>
            <span className="course-fact-value">{Math.max(capacity - enrolled, 0)}</span>
          </div>
        </div>

        <div>
          <div className="capacity-row">
            <span>Enrollment capacity</span>
            <span>{enrolled} / {capacity}</span>
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-label={`${course.courseName} enrollment`}
            aria-valuenow={enrolled}
            aria-valuemin="0"
            aria-valuemax={capacity}
          >
            <div className="progress-value" style={{ width: `${enrollmentPercentage}%` }} />
          </div>
        </div>

        {userRole === 'student' && (
          <button
            type="button"
            onClick={() => onEnroll(course._id)}
            disabled={busy || isEnrolled || !isAvailable}
            className={`button ${isEnrolled || !isAvailable ? 'button-secondary' : 'button-primary'}`}
          >
            {busy ? 'Enrolling…' : isEnrolled ? 'Already enrolled' : !isAvailable ? 'Course full' : 'Enroll in course'}
          </button>
        )}

        {userRole === 'teacher' && (
          <section className="course-card-roster" aria-label={`${course.courseName} enrolled students`}>
            <h3>Enrolled students ({students.length})</h3>
            {rostersLoading ? (
              <p className="form-help">Loading student roster…</p>
            ) : students.length ? (
              <ul className="admin-course-roster">
                {students.map((student) => (
                  <li key={student._id}>
                    <strong>{student.fullName}</strong>
                    {` · ${student.email} · ${student.status}`}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="form-help">No students are enrolled in this course.</p>
            )}
          </section>
        )}

        {canManage && (
          <div className="course-actions">
            <button type="button" className="button button-secondary" disabled={busy} onClick={() => onEdit(course)}>
              <Icon name="edit" size={15} /> Edit
            </button>
            {userRole === 'admin' && (
              <button type="button" className="button button-danger" disabled={busy} onClick={() => onDelete(course)}>
                <Icon name="trash" size={15} /> Remove
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

export default CourseCard;
