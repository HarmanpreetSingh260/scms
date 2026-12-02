import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import courseService from '../../services/courseService';
import enrollmentService from '../../services/enrollmentService';
import feeService from '../../services/feeService';
import Icon from '../Common/Icon';
import StudentFeeDialog from '../Fees/StudentFeeDialog';
import { formatCourseSchedule } from '../../utils/courseSchedule';

const LoadingState = () => (
  <div className="loading-state">
    <div>
      <div className="spinner" />
      Loading your workspace
    </div>
  </div>
);

const Dashboard = () => {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [feesBySemester, setFeesBySemester] = useState({});
  const [feeLoadError, setFeeLoadError] = useState('');
  const [selectedFeeSemester, setSelectedFeeSemester] = useState(null);
  const [courses, setCourses] = useState([]);
  const [courseRosters, setCourseRosters] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyEnrollment, setBusyEnrollment] = useState('');
  const [error, setError] = useState('');
  const [rosterError, setRosterError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;

    const loadWorkspace = async () => {
      setLoading(true);
      setError('');

      try {
        if (user?.role === 'student') {
          const result = await enrollmentService.getEnrollments();
          if (active) setEnrollments(result);
          try {
            const fees = await feeService.getStudentFees();
            if (active) {
              setFeesBySemester(Object.fromEntries(fees.map((fee) => [fee.semester, fee])));
              setFeeLoadError('');
            }
          } catch (feeError) {
            if (active) setFeeLoadError(feeError);
          }
        } else if (user?.role === 'teacher') {
          const result = await courseService.getCourses({
            teacher_id: user._id,
            limit: 100,
            sort: 'courseName'
          });
          if (active) setCourses(result.courses || []);

          try {
            const rosters = await enrollmentService.getTeacherRosters();
            if (active) {
              setCourseRosters(Object.fromEntries(rosters.map((roster) => [roster.courseId, roster.students])));
              setRosterError('');
            }
          } catch (loadRosterError) {
            if (active) setRosterError(loadRosterError);
          }
        }
      } catch (loadError) {
        if (active) setError(loadError);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadWorkspace();
    return () => { active = false; };
  }, [user?._id, user?.role]);

  const completedCount = useMemo(
    () => enrollments.filter((item) => item.status === 'completed').length,
    [enrollments]
  );
  const totalCredits = useMemo(
    () => enrollments.reduce((sum, item) => sum + (Number(item.courseId?.credits) || 0), 0),
    [enrollments]
  );
  const totalSeats = courses.reduce((sum, course) => sum + (Number(course.capacity) || 0), 0);
  const usedSeats = courses.reduce((sum, course) => sum + (Number(course.currentEnrollment) || 0), 0);
  const assignedSemester = Object.keys(feesBySemester).map(Number)[0] || null;

  if (user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  const handleUnenroll = async (enrollment) => {
    const courseName = enrollment.courseId?.courseName || 'this course';
    if (!window.confirm(`Unenroll from ${courseName}?`)) return;

    setBusyEnrollment(enrollment._id);
    setError('');
    setNotice('');
    try {
      await enrollmentService.unenrollCourse(enrollment._id);
      setEnrollments((current) => current.filter((item) => item._id !== enrollment._id));
      setNotice(`You have been unenrolled from ${courseName}.`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusyEnrollment('');
    }
  };

  if (loading) {
    return <div className="page-shell"><LoadingState /></div>;
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">{user?.role === 'teacher' ? 'Faculty workspace' : 'Student workspace'}</p>
          <h1 className="page-title">Welcome back, {user?.fullName?.split(' ')[0] || 'there'}.</h1>
          <p className="page-description">
            {user?.role === 'teacher'
              ? 'Keep track of your courses and student participation.'
              : 'Your learning progress, courses, and academic activity at a glance.'}
          </p>
        </div>
        <Link to="/courses" className="button button-primary">
          <Icon name={user?.role === 'teacher' ? 'book' : 'arrow'} size={16} />
          {user?.role === 'teacher' ? 'Manage courses' : 'Explore courses'}
        </Link>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {user?.role === 'teacher' && rosterError && (
        <div className="alert alert-error" role="alert">
          Student rosters could not be loaded: {rosterError}
        </div>
      )}

      {user?.role === 'student' ? (
        <>
          {feeLoadError && (
            <div className="alert alert-error" role="alert">
              Fee information could not be loaded: {feeLoadError}
            </div>
          )}
          <section className="stat-grid" aria-label="Learning summary">
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Enrolled courses</span><span className="stat-icon"><Icon name="book" /></span></div>
              <p className="stat-value">{enrollments.length}</p>
              <p className="stat-note">Courses in your study plan</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Completed</span><span className="stat-icon"><Icon name="check" /></span></div>
              <p className="stat-value">{completedCount}</p>
              <p className="stat-note">Courses with a recorded grade</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">In progress</span><span className="stat-icon"><Icon name="clock" /></span></div>
              <p className="stat-value">{enrollments.length - completedCount}</p>
              <p className="stat-note">Active learning right now</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Credits</span><span className="stat-icon"><Icon name="chart" /></span></div>
              <p className="stat-value">{totalCredits}</p>
              <p className="stat-note">Across enrolled courses</p>
            </article>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Semester fees</h2>
                <p className="card-subtitle">
                  {assignedSemester
                    ? `View or pay the fee for your assigned semester ${assignedSemester}.`
                    : 'An administrator must assign your semester before fees are available.'}
                </p>
              </div>
              {assignedSemester && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setSelectedFeeSemester(assignedSemester)}
                  disabled={!feesBySemester[assignedSemester]}
                >
                  {feesBySemester[assignedSemester]?.payment?.status === 'paid'
                    || feesBySemester[assignedSemester]?.payment?.status === 'pending'
                    ? 'View fees'
                    : 'Pay fees'}
                </button>
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">My courses</h2>
                <p className="card-subtitle">Your current and completed enrollments</p>
              </div>
              <Link to="/courses" className="button button-secondary">Browse catalog</Link>
            </div>
            {enrollments.length === 0 ? (
              <div className="empty-state">
                <div>
                  <span className="empty-state-icon"><Icon name="book" /></span>
                  <h3>Your learning plan starts here</h3>
                  <p>Browse the catalog and enroll in a course to see your progress on this page.</p>
                </div>
              </div>
            ) : (
              <div className="course-grid card-body">
                {enrollments.map((enrollment) => {
                  const course = enrollment.courseId || {};
                  return (
                    <article className="course-card" key={enrollment._id}>
                      <div className="course-card-top">
                        <div>
                          <span className="course-code">{course.courseCode || 'COURSE'}</span>
                          <h3 className="course-name">{course.courseName || 'Course details unavailable'}</h3>
                        </div>
                        <span className={`badge ${enrollment.status === 'completed' ? 'badge-success' : 'badge-accent'}`}>
                          {enrollment.status}
                        </span>
                      </div>
                      <div className="course-card-body">
                        <p className="course-description">{course.description || 'Continue working through your course material.'}</p>
                        <div className="course-facts">
                          <div><span className="course-fact-label">Credits</span><span className="course-fact-value">{course.credits || '—'}</span></div>
                          <div><span className="course-fact-label">Grade</span><span className="course-fact-value">{enrollment.grade || 'Not graded'}</span></div>
                          <div><span className="course-fact-label">Enrolled</span><span className="course-fact-value">{enrollment.enrollmentDate ? new Date(enrollment.enrollmentDate).toLocaleDateString() : '—'}</span></div>
                          <div><span className="course-fact-label">Semester</span><span className="course-fact-value">{course.semester || '—'}</span></div>
                        </div>
                        {enrollment.status !== 'completed' && (
                          <div className="course-actions">
                            <button
                              type="button"
                              className="button button-secondary"
                              disabled={busyEnrollment === enrollment._id}
                              onClick={() => handleUnenroll(enrollment)}
                            >
                              {busyEnrollment === enrollment._id ? 'Updating…' : 'Unenroll'}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          {selectedFeeSemester !== null && (
            <StudentFeeDialog
              semester={selectedFeeSemester}
              fee={feesBySemester[selectedFeeSemester]}
              onClose={() => setSelectedFeeSemester(null)}
              onSubmitted={(payment) => {
                setFeesBySemester((current) => ({
                  ...current,
                  [selectedFeeSemester]: {
                    ...current[selectedFeeSemester],
                    payment
                  }
                }));
              }}
            />
          )}
        </>
      ) : (
        <>
          <section className="stat-grid" aria-label="Teaching summary">
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">My courses</span><span className="stat-icon"><Icon name="book" /></span></div>
              <p className="stat-value">{courses.length}</p>
              <p className="stat-note">Active courses you manage</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Student enrollments</span><span className="stat-icon"><Icon name="users" /></span></div>
              <p className="stat-value">{usedSeats}</p>
              <p className="stat-note">Across your active courses</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Available seats</span><span className="stat-icon"><Icon name="chart" /></span></div>
              <p className="stat-value">{Math.max(totalSeats - usedSeats, 0)}</p>
              <p className="stat-note">Remaining course capacity</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Average occupancy</span><span className="stat-icon"><Icon name="clock" /></span></div>
              <p className="stat-value">{totalSeats ? `${Math.round((usedSeats / totalSeats) * 100)}%` : '0%'}</p>
              <p className="stat-note">Enrollment compared with capacity</p>
            </article>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Courses I teach</h2>
                <p className="card-subtitle">Course activity and enrollment capacity</p>
              </div>
              <Link to="/courses" className="button button-primary"><Icon name="plus" size={16} /> Add course</Link>
            </div>
            {courses.length === 0 ? (
              <div className="empty-state">
                <div>
                  <span className="empty-state-icon"><Icon name="book" /></span>
                  <h3>No courses assigned yet</h3>
                  <p>Create a course to start organizing your teaching workspace.</p>
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Course</th><th>Semester</th><th>Schedule</th><th>Enrollment</th><th>Students</th></tr></thead>
                  <tbody>
                    {courses.map((course) => (
                      <tr key={course._id}>
                        <td><strong>{course.courseName}</strong><br /><span className="course-code">{course.courseCode}</span></td>
                        <td>{course.semester}</td>
                        <td>{formatCourseSchedule(course)}</td>
                        <td><span className="badge badge-accent">{course.currentEnrollment}/{course.capacity}</span></td>
                        <td>
                          {(courseRosters[course._id] || []).length ? (
                            <ul className="admin-course-roster">
                              {courseRosters[course._id].map((student) => (
                                <li key={student._id}>
                                  <strong>{student.fullName}</strong>
                                  {` · ${student.email} · ${student.status}`}
                                </li>
                              ))}
                            </ul>
                          ) : rosterError ? 'Roster unavailable' : 'No enrollments'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default Dashboard;
