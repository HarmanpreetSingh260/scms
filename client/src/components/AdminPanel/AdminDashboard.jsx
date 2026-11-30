import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import adminService from '../../services/adminService';
import courseService from '../../services/courseService';
import Icon from '../Common/Icon';
import AdminFeeManagement from '../Fees/AdminFeeManagement';

const INITIAL_STATS = {
  totalStudents: 0,
  totalTeachers: 0,
  totalCourses: 0,
  totalEnrollments: 0,
  activeCourses: 0,
  averageEnrollmentPerCourse: 0
};

const EMPTY_ACADEMIC_OVERVIEW = {
  students: [],
  teachers: [],
  courses: [],
  allocations: [],
  results: [],
  events: []
};

const ACADEMIC_TABS = [
  ['students', 'Students'],
  ['faculty', 'Faculty'],
  ['teaching', 'Teaching assignments'],
  ['allocations', 'Student courses'],
  ['results', 'Results'],
  ['events', 'Events & deadlines']
];

const formatDate = (value) => value ? new Date(value).toLocaleString() : '—';

const downloadCsv = (filename, rows) => {
  const csv = rows.map((row) => row.map((value) => {
    const safeValue = String(value ?? '').replace(/"/g, '""');
    return `"${safeValue}"`;
  }).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const AdminDashboard = () => {
  const [statistics, setStatistics] = useState(INITIAL_STATS);
  const [courses, setCourses] = useState([]);
  const [academicOverview, setAcademicOverview] = useState(EMPTY_ACADEMIC_OVERVIEW);
  const [academicTab, setAcademicTab] = useState('students');
  const [users, setUsers] = useState([]);
  const [userType, setUserType] = useState('student');
  const [search, setSearch] = useState('');
  const [allocationStudentId, setAllocationStudentId] = useState('');
  const [allocationSemester, setAllocationSemester] = useState('');
  const [allocationCourseId, setAllocationCourseId] = useState('');
  const [allocationBusy, setAllocationBusy] = useState(false);
  const [allocationError, setAllocationError] = useState('');
  const [allocationNotice, setAllocationNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [academicLoading, setAcademicLoading] = useState(true);
  const [busyUser, setBusyUser] = useState('');
  const [error, setError] = useState('');
  const [academicError, setAcademicError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const loadOverview = async () => {
      setLoading(true);
      setError('');
      try {
        const [stats, courseResult] = await Promise.all([
          adminService.getStatistics(),
          courseService.getCourses({ limit: 100, sort: '-createdAt' })
        ]);
        if (active) {
          setStatistics({ ...INITIAL_STATS, ...stats });
          setCourses(courseResult.courses || []);
        }
      } catch (requestError) {
        if (active) setError(requestError);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadOverview();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    adminService.getAcademicOverview()
      .then((result) => {
        if (active) setAcademicOverview({ ...EMPTY_ACADEMIC_OVERVIEW, ...result });
      })
      .catch((requestError) => {
        if (active) setAcademicError(requestError);
      })
      .finally(() => {
        if (active) setAcademicLoading(false);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setUsersLoading(true);
      try {
        const result = userType === 'student'
          ? await adminService.getStudents(search.trim())
          : await adminService.getTeachers();
        if (active) {
          const normalizedSearch = search.trim().toLowerCase();
          setUsers(userType === 'teacher' && normalizedSearch
            ? result.filter((user) => `${user.fullName} ${user.email}`.toLowerCase().includes(normalizedSearch))
            : result);
        }
      } catch (requestError) {
        if (active) setError(requestError);
      } finally {
        if (active) setUsersLoading(false);
      }
    }, 140);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [userType, search]);

  const enrollmentMax = useMemo(
    () => Math.max(...courses.map((course) => Number(course.currentEnrollment) || 0), 1),
    [courses]
  );

  const allocationsByStudent = useMemo(() => academicOverview.allocations.reduce((grouped, allocation) => {
    const studentId = allocation.student?._id;
    if (!studentId) return grouped;
    grouped[studentId] = [...(grouped[studentId] || []), allocation];
    return grouped;
  }, {}), [academicOverview.allocations]);

  const coursesByTeacher = useMemo(() => academicOverview.courses.reduce((grouped, course) => {
    const teacherId = course.teacher?._id;
    if (!teacherId) return grouped;
    grouped[teacherId] = [...(grouped[teacherId] || []), course];
    return grouped;
  }, {}), [academicOverview.courses]);

  const allocationsByCourse = useMemo(() => academicOverview.allocations.reduce((grouped, allocation) => {
    const courseId = allocation.course?._id;
    if (!courseId) return grouped;
    grouped[courseId] = [...(grouped[courseId] || []), allocation];
    return grouped;
  }, {}), [academicOverview.allocations]);

  const activeStudents = useMemo(
    () => academicOverview.students.filter((student) => student.isActive),
    [academicOverview.students]
  );

  const allocationCourses = useMemo(() => academicOverview.courses.filter((course) => {
    if (!course.isActive || course.semester !== Number(allocationSemester)) return false;
    if (!allocationStudentId) return true;
    return !(allocationsByStudent[allocationStudentId] || [])
      .some((allocation) => allocation.course?._id === course._id);
  }), [academicOverview.courses, allocationSemester, allocationStudentId, allocationsByStudent]);

  const refreshStatistics = async () => {
    const stats = await adminService.getStatistics();
    setStatistics({ ...INITIAL_STATS, ...stats });
  };

  const handleRoleChange = async (user, role) => {
    if (role === user.role) return;
    setBusyUser(user._id);
    setError('');
    setNotice('');
    try {
      await adminService.updateUserRole(user._id, role);
      setUsers((current) => current.filter((item) => item._id !== user._id));
      await refreshStatistics();
      setNotice(`${user.fullName}'s role was updated to ${role}.`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusyUser('');
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Remove ${user.fullName} (${user.email})? This action cannot be undone.`)) return;
    setBusyUser(user._id);
    setError('');
    setNotice('');
    try {
      await adminService.deleteUser(user._id);
      setUsers((current) => current.filter((item) => item._id !== user._id));
      await refreshStatistics();
      setNotice(`${user.fullName} was removed.`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusyUser('');
    }
  };

  const handleAssignCourse = async (event) => {
    event.preventDefault();
    setAllocationBusy(true);
    setAllocationError('');
    setAllocationNotice('');
    try {
      await adminService.assignStudentToCourse(
        allocationStudentId,
        allocationCourseId,
        Number(allocationSemester)
      );
      const result = await adminService.getAcademicOverview();
      setAcademicOverview({ ...EMPTY_ACADEMIC_OVERVIEW, ...result });
      setAllocationCourseId('');
      setAllocationNotice('Student assigned to the course for the selected semester.');
    } catch (requestError) {
      setAllocationError(requestError);
    } finally {
      setAllocationBusy(false);
    }
  };

  const exportReport = () => {
    const rows = [
      ['SCMS system report', new Date().toLocaleString()],
      [],
      ['Metric', 'Value'],
      ['Total students', statistics.totalStudents],
      ['Total teachers', statistics.totalTeachers],
      ['Total courses', statistics.totalCourses],
      ['Active courses', statistics.activeCourses],
      ['Total enrollments', statistics.totalEnrollments],
      ['Average enrollments per course', statistics.averageEnrollmentPerCourse]
    ];
    downloadCsv('scms-system-report.csv', rows);
  };

  if (loading) {
    return <div className="page-shell"><div className="loading-state"><div><div className="spinner" />Loading system overview</div></div></div>;
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">System administration</p>
          <h1 className="page-title">A clear view of your campus.</h1>
          <p className="page-description">Monitor course activity, enrollments, and user access from one place.</p>
        </div>
        <div className="course-actions">
          <button type="button" className="button button-secondary" onClick={exportReport}>
            <Icon name="download" size={16} /> Export report
          </button>
          <Link to="/courses" className="button button-primary"><Icon name="book" size={16} /> Manage courses</Link>
        </div>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <section className="stat-grid" aria-label="System statistics">
        <article className="stat-card">
          <div className="stat-card-top"><span className="stat-label">Students</span><span className="stat-icon"><Icon name="users" /></span></div>
          <p className="stat-value">{Number(statistics.totalStudents).toLocaleString()}</p>
          <p className="stat-note">Registered student accounts</p>
        </article>
        <article className="stat-card">
          <div className="stat-card-top"><span className="stat-label">Faculty</span><span className="stat-icon"><Icon name="user" /></span></div>
          <p className="stat-value">{Number(statistics.totalTeachers).toLocaleString()}</p>
          <p className="stat-note">Registered teacher accounts</p>
        </article>
        <article className="stat-card">
          <div className="stat-card-top"><span className="stat-label">Active courses</span><span className="stat-icon"><Icon name="book" /></span></div>
          <p className="stat-value">{Number(statistics.activeCourses).toLocaleString()}</p>
          <p className="stat-note">{statistics.totalCourses} courses in the system</p>
        </article>
        <article className="stat-card">
          <div className="stat-card-top"><span className="stat-label">Enrollments</span><span className="stat-icon"><Icon name="chart" /></span></div>
          <p className="stat-value">{Number(statistics.totalEnrollments).toLocaleString()}</p>
          <p className="stat-note">Avg. {statistics.averageEnrollmentPerCourse} per course</p>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Enrollment by course</h2>
              <p className="card-subtitle">Current seats filled across active courses</p>
            </div>
            <span className="badge badge-accent">{courses.length} courses</span>
          </div>
          {courses.length === 0 ? (
            <div className="empty-state">
              <div><span className="empty-state-icon"><Icon name="book" /></span><h3>No course data yet</h3><p>Create a course to start monitoring enrollment.</p></div>
            </div>
          ) : (
            <div className="card-body chart-bars">
              {courses.slice(0, 7).map((course) => {
                const enrolled = Number(course.currentEnrollment) || 0;
                return (
                  <div className="chart-row" key={course._id}>
                    <span title={course.courseName}>{course.courseCode}</span>
                    <div className="chart-bar-track" role="img" aria-label={`${course.courseName}: ${enrolled} students enrolled`}>
                      <div className="chart-bar" style={{ width: `${Math.min((enrolled / enrollmentMax) * 100, 100)}%` }} />
                    </div>
                    <strong>{enrolled}</strong>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Administration</h2>
              <p className="card-subtitle">Common system tasks</p>
            </div>
          </div>
          <div className="card-body chart-bars">
            <button type="button" className="button button-secondary" onClick={() => document.getElementById('user-directory')?.scrollIntoView({ behavior: 'smooth' })}>
              <Icon name="users" size={16} /> Manage user accounts
            </button>
            <Link to="/courses" className="button button-secondary"><Icon name="book" size={16} /> Add or update courses</Link>
            <button type="button" className="button button-secondary" onClick={exportReport}>
              <Icon name="download" size={16} /> Download system report
            </button>
            <Link to="/calendar" className="button button-secondary"><Icon name="calendar" size={16} /> View events calendar</Link>
            <Link to="/attendance" className="button button-secondary"><Icon name="check" size={16} /> View attendance</Link>
            <p className="form-help">Role changes and user removal are recorded against the live account list.</p>
          </div>
        </article>
      </section>

      <section className="card admin-course-allocation">
        <div className="card-header">
          <div>
            <h2 className="card-title">Assign a student to a course</h2>
            <p className="card-subtitle">Students and active courses are matched by semester.</p>
          </div>
        </div>
        <div className="card-body">
          {allocationError && <div className="alert alert-error" role="alert">{allocationError}</div>}
          {allocationNotice && <div className="alert alert-success" role="status">{allocationNotice}</div>}
          <form className="form-grid" onSubmit={handleAssignCourse}>
            <label className="form-field">
              <span className="form-label">Student *</span>
              <select
                className="form-control"
                value={allocationStudentId}
                onChange={(event) => {
                  const selectedStudent = activeStudents.find((student) => student._id === event.target.value);
                  setAllocationStudentId(event.target.value);
                  setAllocationSemester(selectedStudent?.semester ? String(selectedStudent.semester) : '');
                  setAllocationCourseId('');
                  setAllocationError('');
                  setAllocationNotice('');
                }}
                required
                disabled={academicLoading || Boolean(academicError)}
              >
                <option value="">{activeStudents.length ? 'Select a student' : 'No active students available'}</option>
                {activeStudents.map((student) => (
                  <option key={student._id} value={student._id}>
                    {student.fullName} - {student.semester ? `Semester ${student.semester}` : 'Semester not set'}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span className="form-label">Semester *</span>
              <select
                className="form-control"
                value={allocationSemester}
                onChange={(event) => {
                  setAllocationSemester(event.target.value);
                  setAllocationCourseId('');
                  setAllocationError('');
                  setAllocationNotice('');
                }}
                required
                disabled={!allocationStudentId}
              >
                <option value="">Select semester</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => (
                  <option key={semester} value={semester}>Semester {semester}</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span className="form-label">Course *</span>
              <select
                className="form-control"
                value={allocationCourseId}
                onChange={(event) => {
                  setAllocationCourseId(event.target.value);
                  setAllocationError('');
                  setAllocationNotice('');
                }}
                required
                disabled={!allocationStudentId || !allocationSemester}
              >
                <option value="">{allocationCourses.length ? 'Select a course' : 'No available courses for this semester'}</option>
                {allocationCourses.map((course) => (
                  <option key={course._id} value={course._id}>
                    {course.courseCode} - {course.courseName} ({course.currentEnrollment}/{course.capacity})
                  </option>
                ))}
              </select>
            </label>
            <div className="form-field form-field-full">
              <p className="form-help">
                The selected semester must match the course. Choosing a different semester updates the student&apos;s academic profile.
              </p>
              <button
                type="submit"
                className="button button-primary"
                disabled={allocationBusy || academicLoading || Boolean(academicError) || !allocationStudentId || !allocationSemester || !allocationCourseId}
              >
                {allocationBusy ? 'Assigning course...' : 'Assign course'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="card admin-academic-overview">
        <div className="card-header">
          <div>
            <h2 className="card-title">Academic overview</h2>
            <p className="card-subtitle">Student records, faculty assignments, enrollments, results, and scheduled items</p>
          </div>
          <div className="section-tabs" role="tablist" aria-label="Academic overview">
            {ACADEMIC_TABS.map(([tab, label]) => (
              <button
                type="button"
                key={tab}
                role="tab"
                aria-selected={academicTab === tab}
                className={`section-tab${academicTab === tab ? ' section-tab-active' : ''}`}
                onClick={() => setAcademicTab(tab)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="card-body">
          {academicError && <div className="alert alert-error" role="alert">{academicError}</div>}
          {academicLoading ? (
            <div className="loading-state"><div><div className="spinner" />Loading academic records</div></div>
          ) : academicError ? null : (
            <div className="table-wrap">
              <table className="data-table">
                {academicTab === 'students' && (
                  <>
                    <thead><tr><th>Student</th><th>Academic details</th><th>GPA / credits</th><th>Allocated courses</th><th>Account</th></tr></thead>
                    <tbody>
                      {academicOverview.students.length ? academicOverview.students.map((student) => {
                        const studentAllocations = allocationsByStudent[student._id] || [];
                        return (
                          <tr key={student._id}>
                            <td><div className="table-person-copy"><Link className="admin-user-link" to={`/admin/users/${student._id}`}>{student.fullName}</Link><small>{student.email}</small><small>{student.phone || 'No phone on record'}</small></div></td>
                            <td>{student.semester ? `Semester ${student.semester}` : 'Semester not set'}<br /><small>{student.enrollmentYear ? `Entry year ${student.enrollmentYear}` : 'Entry year not set'}</small></td>
                            <td>{student.gpa ?? '—'} / {student.totalCredits ?? '—'} credits</td>
                            <td>{studentAllocations.length ? studentAllocations.map((allocation) => allocation.course?.courseCode).filter(Boolean).join(', ') : 'None'}</td>
                            <td><span className={student.isActive ? 'badge badge-success' : 'badge'}>{student.isActive ? 'Active' : 'Inactive'}</span></td>
                          </tr>
                        );
                      }) : <tr><td colSpan="5">No student records found.</td></tr>}
                    </tbody>
                  </>
                )}

                {academicTab === 'faculty' && (
                  <>
                    <thead><tr><th>Faculty member</th><th>Contact</th><th>Department / qualifications</th><th>Teaching courses</th><th>Account</th></tr></thead>
                    <tbody>
                      {academicOverview.teachers.length ? academicOverview.teachers.map((teacher) => {
                        const teachingCourses = coursesByTeacher[teacher._id] || [];
                        return (
                          <tr key={teacher._id}>
                            <td><div className="table-person-copy"><Link className="admin-user-link" to={`/admin/users/${teacher._id}`}>{teacher.fullName}</Link><small>{teacher.email}</small></div></td>
                            <td>{teacher.phone || 'No phone on record'}</td>
                            <td>{teacher.department || 'Department not set'}<br /><small>{teacher.qualifications || 'Qualifications not set'}</small><br /><small>{teacher.experience != null ? `${teacher.experience} years' experience` : 'Experience not set'}</small></td>
                            <td>{teachingCourses.length ? teachingCourses.map((course) => course.courseCode).join(', ') : 'No courses assigned'}</td>
                            <td><span className={teacher.isActive ? 'badge badge-success' : 'badge'}>{teacher.isActive ? 'Active' : 'Inactive'}</span></td>
                          </tr>
                        );
                      }) : <tr><td colSpan="5">No faculty records found.</td></tr>}
                    </tbody>
                  </>
                )}

                {academicTab === 'teaching' && (
                  <>
                    <thead><tr><th>Course</th><th>Semester</th><th>Assigned teacher</th><th>Teacher email</th><th>Students</th><th>Status</th></tr></thead>
                    <tbody>
                      {academicOverview.courses.length ? academicOverview.courses.map((course) => {
                        const activeEnrollments = (allocationsByCourse[course._id] || []).filter((allocation) => allocation.status === 'active').length;
                        return (
                          <tr key={course._id}>
                            <td><div className="table-person-copy"><strong>{course.courseCode}</strong><small>{course.courseName}</small></div></td>
                            <td>{course.semester}</td>
                            <td>{course.teacher?.role === 'teacher' ? <Link className="admin-user-link" to={`/admin/users/${course.teacher._id}`}>{course.teacher.fullName}</Link> : course.teacher ? `${course.teacher.fullName} (Admin)` : 'No teacher assigned'}</td>
                            <td>{course.teacher?.email || '—'}</td>
                            <td>{activeEnrollments}</td>
                            <td><span className={course.isActive ? 'badge badge-success' : 'badge'}>{course.isActive ? 'Active' : 'Inactive'}</span></td>
                          </tr>
                        );
                      }) : <tr><td colSpan="6">No courses found.</td></tr>}
                    </tbody>
                  </>
                )}

                {academicTab === 'allocations' && (
                  <>
                    <thead><tr><th>Student</th><th>Course</th><th>Teacher</th><th>Semester</th><th>Enrollment date</th><th>Status</th></tr></thead>
                    <tbody>
                      {academicOverview.allocations.length ? academicOverview.allocations.map((allocation) => (
                        <tr key={allocation._id}>
                          <td><div className="table-person-copy">{allocation.student ? <Link className="admin-user-link" to={`/admin/users/${allocation.student._id}`}>{allocation.student.fullName}</Link> : <strong>Student not found</strong>}<small>{allocation.student?.email || ''}</small></div></td>
                          <td><div className="table-person-copy"><strong>{allocation.course?.courseCode || 'Course not found'}</strong><small>{allocation.course?.courseName || ''}</small></div></td>
                          <td>{allocation.course?.teacher?.fullName || 'No teacher assigned'}</td>
                          <td>{allocation.course?.semester ?? '—'}</td>
                          <td>{formatDate(allocation.enrollmentDate)}</td>
                          <td>{allocation.status}</td>
                        </tr>
                      )) : <tr><td colSpan="6">No course allocations found.</td></tr>}
                    </tbody>
                  </>
                )}

                {academicTab === 'results' && (
                  <>
                    <thead><tr><th>Student</th><th>Course</th><th>Teacher</th><th>Grade</th><th>Grade points</th><th>Status</th></tr></thead>
                    <tbody>
                      {academicOverview.results.length ? academicOverview.results.map((result) => (
                        <tr key={result._id}>
                          <td><div className="table-person-copy">{result.student ? <Link className="admin-user-link" to={`/admin/users/${result.student._id}`}>{result.student.fullName}</Link> : <strong>Student not found</strong>}<small>{result.student?.email || ''}</small></div></td>
                          <td><div className="table-person-copy"><strong>{result.course?.courseCode || 'Course not found'}</strong><small>{result.course?.courseName || ''}</small></div></td>
                          <td>{result.course?.teacher?.role === 'teacher' ? <Link className="admin-user-link" to={`/admin/users/${result.course.teacher._id}`}>{result.course.teacher.fullName}</Link> : result.course?.teacher?.fullName || 'No teacher assigned'}</td>
                          <td><span className="badge badge-accent">{result.grade}</span></td>
                          <td>{result.gradePoints ?? '—'}</td>
                          <td>{result.status}</td>
                        </tr>
                      )) : <tr><td colSpan="6">No results have been recorded yet.</td></tr>}
                    </tbody>
                  </>
                )}

                {academicTab === 'events' && (
                  <>
                    <thead><tr><th>Type</th><th>Title</th><th>Course</th><th>Semester</th><th>Scheduled time / deadline</th><th>Details</th></tr></thead>
                    <tbody>
                      {academicOverview.events.length ? academicOverview.events.map((item) => (
                        <tr key={`${item.kind}-${item._id}`}>
                          <td>{item.kind === 'assignment' ? 'Assignment deadline' : item.eventType || 'Event'}</td>
                          <td>{item.title}</td>
                          <td><div className="table-person-copy"><strong>{item.course?.courseCode || 'Course not found'}</strong><small>{item.course?.courseName || ''}</small></div></td>
                          <td>{item.course?.semester ?? '—'}</td>
                          <td>{formatDate(item.startsAt || item.dueAt)}</td>
                          <td>{item.description || '—'}</td>
                        </tr>
                      )) : <tr><td colSpan="6">No events or assignment deadlines found.</td></tr>}
                    </tbody>
                  </>
                )}
              </table>
            </div>
          )}
        </div>
      </section>

      <AdminFeeManagement />

      <section className="card" id="user-directory" style={{ marginTop: 16 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">User accounts</h2>
            <p className="card-subtitle">Manage student and teacher access</p>
          </div>
          <div className="section-tabs" role="tablist" aria-label="User type">
            {['student', 'teacher'].map((type) => (
              <button
                type="button"
                key={type}
                role="tab"
                aria-selected={userType === type}
                className={`section-tab${userType === type ? ' section-tab-active' : ''}`}
                onClick={() => setUserType(type)}
              >
                {type === 'student' ? 'Students' : 'Teachers'}
              </button>
            ))}
          </div>
        </div>
        <div className="card-body">
          <label className="search-control" style={{ maxWidth: 360, marginBottom: 15 }}>
            <Icon name="search" size={17} />
            <input
              type="search"
              className="form-control"
              placeholder={`Search ${userType}s by name or email`}
              aria-label={`Search ${userType}s`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          {usersLoading ? (
            <div className="loading-state"><div><div className="spinner" />Loading accounts</div></div>
          ) : users.length === 0 ? (
            <div className="empty-state">
              <div><span className="empty-state-icon"><Icon name="users" /></span><h3>No accounts found</h3><p>Try a different search or check back after accounts are created.</p></div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>User</th><th>Phone</th><th>Joined</th><th>Permission</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user._id}>
                      <td>
                        <div className="table-person">
                          <span className="avatar avatar-sidebar">
                            {user.avatar ? <img src={user.avatar} alt="" /> : user.fullName?.trim().charAt(0).toUpperCase() || <Icon name="user" />}
                          </span>
                          <span className="table-person-copy"><Link className="admin-user-link" to={`/admin/users/${user._id}`}>{user.fullName}</Link><small>{user.email}</small></span>
                        </div>
                      </td>
                      <td>{user.phone || '—'}</td>
                      <td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</td>
                      <td>
                        <select
                          className="form-control role-select"
                          aria-label={`Change role for ${user.fullName}`}
                          value={user.role}
                          disabled={busyUser === user._id}
                          onChange={(event) => handleRoleChange(user, event.target.value)}
                        >
                          <option value="student">Student</option>
                          <option value="teacher">Teacher</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="button button-danger"
                          disabled={busyUser === user._id}
                          onClick={() => handleDeleteUser(user)}
                        >
                          <Icon name="trash" size={14} /> Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default AdminDashboard;
