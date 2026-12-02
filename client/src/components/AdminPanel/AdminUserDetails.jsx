import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import adminService from '../../services/adminService';
import { formatCourseSchedule } from '../../utils/courseSchedule';
import Icon from '../Common/Icon';

const formatDate = (value) => value
  ? new Date(value.includes('T') ? value : `${value}T00:00:00`).toLocaleDateString()
  : '—';

const AdminUserDetails = () => {
  const { userId } = useParams();
  const [details, setDetails] = useState(null);
  const [semester, setSemester] = useState('');
  const [courseId, setCourseId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDetails = async (active = () => true) => {
    setError('');
    try {
      const result = await adminService.getUserDetails(userId);
      if (active()) {
        setDetails(result);
        setSemester(result.studentProfile?.semester ? String(result.studentProfile.semester) : '');
      }
    } catch (requestError) {
      if (active()) setError(requestError);
    } finally {
      if (active()) setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadDetails(() => active);
    return () => { active = false; };
  }, [userId]);

  const assignableCourses = useMemo(() => {
    if (!details) return [];
    if (details.user.role === 'student') {
      const existingCourseIds = new Set(
        details.enrollments.map((enrollment) => enrollment.course?._id).filter(Boolean)
      );
      return details.availableCourses.filter((course) => (
        course.semester === Number(semester)
        && !existingCourseIds.has(course._id)
      ));
    }

    const assignedCourseIds = new Set(details.courses.map((course) => course._id));
    return details.availableCourses.filter((course) => !assignedCourseIds.has(course._id));
  }, [details, semester]);

  const handleAssignCourse = async (event) => {
    event.preventDefault();
    if (!details || !courseId || (details.user.role === 'student' && !semester)) return;

    const course = assignableCourses.find((item) => item._id === courseId);
    if (details.user.role === 'teacher' && course?.teacher
      && !window.confirm(`${course.courseCode} is currently assigned to ${course.teacher.fullName}. Reassign it to ${details.user.fullName}?`)) {
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (details.user.role === 'student') {
        await adminService.assignStudentToCourse(details.user._id, courseId, Number(semester));
        setNotice('Course assigned to the student.');
      } else {
        await adminService.assignCourseToTeacher(details.user._id, courseId);
        setNotice('Course assigned to the teacher.');
      }
      setCourseId('');
      await loadDetails();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSemester = async (event) => {
    event.preventDefault();
    if (!details || !semester) return;

    setSaving(true);
    setError('');
    setNotice('');
    try {
      await adminService.assignStudentSemester(details.user._id, Number(semester));
      await loadDetails();
      setNotice(`Student assigned to semester ${semester}.`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="page-shell"><div className="loading-state"><div><div className="spinner" />Loading user details</div></div></div>;
  }

  if (error && !details) {
    return (
      <div className="page-shell">
        <Link to="/admin" className="button button-secondary"><Icon name="arrow" className="calendar-previous-icon" size={16} /> Back to administration</Link>
        <div className="alert alert-error" role="alert" style={{ marginTop: 16 }}>{error}</div>
      </div>
    );
  }

  if (!details) return null;
  const isStudent = details.user.role === 'student';
  const profile = isStudent ? details.studentProfile : details.teacherProfile;

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">Administrator · {isStudent ? 'Student' : 'Faculty'} record</p>
          <h1 className="page-title">{details.user.fullName}</h1>
          <p className="page-description">{details.user.email}</p>
        </div>
        <Link to="/admin" className="button button-secondary"><Icon name="arrow" className="calendar-previous-icon" size={16} /> Back to administration</Link>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Personal and academic details</h2>
            <p className="card-subtitle">Account created {formatDate(details.user.createdAt)}</p>
          </div>
          <span className={`badge ${details.user.isActive ? 'badge-success' : ''}`}>{details.user.isActive ? 'Active account' : 'Inactive account'}</span>
        </div>
        <div className="card-body admin-user-details-grid">
          <div className="admin-user-detail"><span>Phone</span><strong>{details.user.phone || 'Not provided'}</strong></div>
          <div className="admin-user-detail"><span>Date of birth</span><strong>{formatDate(details.user.dateOfBirth)}</strong></div>
          <div className="admin-user-detail"><span>Biography</span><strong>{details.user.bio || 'Not provided'}</strong></div>
          {isStudent ? (
            <>
              <div className="admin-user-detail"><span>College / university</span><strong>{profile?.college_name || 'Not provided'}</strong></div>
              <div className="admin-user-detail"><span>URN</span><strong>{profile?.urn || 'Not provided'}</strong></div>
              <div className="admin-user-detail"><span>Current semester</span><strong>{profile?.semester ? `Semester ${profile.semester}` : 'Not set'}</strong></div>
              <div className="admin-user-detail"><span>Enrollment year</span><strong>{profile?.enrollment_year || 'Not set'}</strong></div>
              <div className="admin-user-detail"><span>GPA / credits</span><strong>{profile?.gpa ?? '—'} / {profile?.total_credits ?? '—'}</strong></div>
            </>
          ) : (
            <>
              <div className="admin-user-detail"><span>Department</span><strong>{profile?.department || 'Not provided'}</strong></div>
              <div className="admin-user-detail"><span>Qualifications</span><strong>{profile?.qualifications || 'Not provided'}</strong></div>
              <div className="admin-user-detail"><span>Experience</span><strong>{profile?.experience != null ? `${profile.experience} years` : 'Not provided'}</strong></div>
            </>
          )}
        </div>
      </section>

      {isStudent && (
        <section className="card admin-user-assignment">
          <div className="card-header">
            <div>
              <h2 className="card-title">Assign academic semester</h2>
              <p className="card-subtitle">The student can browse courses and submit fees for this semester only.</p>
            </div>
          </div>
          <div className="card-body">
            <form className="form-grid" onSubmit={handleAssignSemester}>
              <label className="form-field">
                <span className="form-label">Semester *</span>
                <select
                  className="form-control"
                  value={semester}
                  onChange={(event) => {
                    setSemester(event.target.value);
                    setError('');
                    setNotice('');
                  }}
                  required
                >
                  <option value="">Select semester</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((value) => (
                    <option key={value} value={value}>Semester {value}</option>
                  ))}
                </select>
              </label>
              <div className="form-field">
                <button type="submit" className="button button-primary" disabled={saving || !semester}>
                  {saving ? 'Saving...' : 'Assign semester'}
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      <section className="card admin-user-assignment">
        <div className="card-header">
          <div>
            <h2 className="card-title">Assign a course</h2>
            <p className="card-subtitle">
              {isStudent
                ? `Assign an active course from ${semester ? `semester ${semester}` : 'the student’s assigned semester'}.`
                : 'Assign an active course to this teacher. Reassigning changes the course owner.'}
            </p>
          </div>
        </div>
        <div className="card-body">
          <form className="form-grid" onSubmit={handleAssignCourse}>
            {isStudent && (
              <div className="form-field">
                <span className="form-label">Assigned semester</span>
                <strong>{semester ? `Semester ${semester}` : 'Not assigned'}</strong>
              </div>
            )}
            <label className="form-field">
              <span className="form-label">Course *</span>
              <select
                className="form-control"
                value={courseId}
                onChange={(event) => setCourseId(event.target.value)}
                required
                disabled={isStudent && !semester}
              >
                <option value="">{!semester && isStudent ? 'Assign a semester first' : assignableCourses.length ? 'Select a course' : 'No available courses'}</option>
                {assignableCourses.map((course) => (
                  <option key={course._id} value={course._id}>
                    {course.courseCode} - {course.courseName} (Semester {course.semester})
                    {details.user.role === 'teacher' && course.teacher ? ` · Currently: ${course.teacher.fullName}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-field form-field-full">
              {isStudent && (
                <p className="form-help">A course assignment does not change the student&apos;s assigned semester.</p>
              )}
              <button type="submit" className="button button-primary" disabled={saving || !courseId || (isStudent && !semester)}>
                {saving ? 'Assigning...' : 'Assign course'}
              </button>
            </div>
          </form>
        </div>
      </section>

      {isStudent ? (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Enrolled courses and results</h2>
              <p className="card-subtitle">{details.enrollments.length} course records</p>
            </div>
          </div>
          {details.enrollments.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Course</th><th>Semester</th><th>Teacher</th><th>Credits</th><th>Result</th><th>Status</th></tr></thead>
                <tbody>
                  {details.enrollments.map((enrollment) => (
                    <tr key={enrollment._id}>
                      <td><div className="table-person-copy"><strong>{enrollment.course?.courseCode || 'Course unavailable'}</strong><small>{enrollment.course?.courseName || ''}</small></div></td>
                      <td>{enrollment.course?.semester ?? '—'}</td>
                      <td>{enrollment.course?.teacher?.role === 'teacher' ? (
                        <Link className="admin-user-link" to={`/admin/users/${enrollment.course.teacher._id}`}>{enrollment.course.teacher.fullName}</Link>
                      ) : enrollment.course?.teacher?.fullName || '—'}</td>
                      <td>{enrollment.course?.credits ?? '—'}</td>
                      <td>{enrollment.grade || 'Not recorded'}{enrollment.gradePoints != null ? ` (${enrollment.gradePoints})` : ''}</td>
                      <td>{enrollment.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-state"><div><h3>No course assignments yet</h3><p>Assign a course above to add it to this student&apos;s record.</p></div></div>}
        </section>
      ) : (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Courses taught</h2>
              <p className="card-subtitle">{details.courses.length} course assignments</p>
            </div>
          </div>
          {details.courses.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Course</th><th>Semester</th><th>Schedule</th><th>Students</th><th>Enrollment records</th></tr></thead>
                <tbody>
                  {details.courses.map((course) => (
                    <tr key={course._id}>
                      <td><div className="table-person-copy"><strong>{course.courseCode}</strong><small>{course.courseName}</small></div></td>
                      <td>{course.semester}</td>
                      <td>{formatCourseSchedule(course)}</td>
                      <td>{course.currentEnrollment}/{course.capacity}</td>
                      <td>
                        {course.students.length ? (
                          <details>
                            <summary>{course.students.length} students</summary>
                            <ul className="admin-course-roster">
                              {course.students.map((enrollment) => (
                                <li key={enrollment._id}>
                                  <Link className="admin-user-link" to={`/admin/users/${enrollment.student?._id}`}>
                                    {enrollment.student?.fullName || 'Student'}
                                  </Link>
                                  {enrollment.grade ? ` · ${enrollment.grade}` : ''}
                                  {` · ${enrollment.status}`}
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : 'No students assigned'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-state"><div><h3>No courses assigned</h3><p>Assign an active course above to this teacher.</p></div></div>}
        </section>
      )}
    </div>
  );
};

export default AdminUserDetails;
