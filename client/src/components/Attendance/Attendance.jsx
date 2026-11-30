import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import attendanceService from '../../services/attendanceService';
import courseService from '../../services/courseService';
import Icon from '../Common/Icon';

const isSessionActive = (session) => (
  session.isOpen && new Date(session.expiresAt).getTime() > Date.now()
);

const formatDate = (date) => new Date(date).toLocaleString([], {
  dateStyle: 'medium',
  timeStyle: 'short'
});

const StatusBadge = ({ status }) => {
  const tone = status === 'present'
    ? 'badge-success'
    : status === 'absent'
      ? 'badge-warning'
      : 'badge-accent';

  return <span className={`badge ${tone}`}>{status?.replace('_', ' ') || 'Not marked'}</span>;
};

const StudentSessionCard = ({ session, onCheckedIn }) => {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = isSessionActive(session);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!password.trim()) {
      setError('Enter the attendance password shared by your teacher.');
      return;
    }

    setBusy(true);
    try {
      await attendanceService.checkIn(session._id, password);
      setPassword('');
      onCheckedIn(session._id);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="card attendance-session-card">
      <div className="card-header">
        <div>
          <span className="course-code">{session.course?.courseCode || 'COURSE'}</span>
          <h2 className="card-title">{session.course?.courseName || session.title}</h2>
        </div>
        <StatusBadge status={session.attendanceStatus || (active ? 'open' : 'closed')} />
      </div>
      <div className="card-body">
        <p className="session-title">{session.title}</p>
        <p className="session-meta"><Icon name="clock" size={15} /> Started {formatDate(session.sessionDate)}</p>
        {session.attendanceStatus === 'present' ? (
          <div className="alert alert-success" role="status">
            Attendance recorded{session.checkedInAt ? ` at ${new Date(session.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}.
          </div>
        ) : session.attendanceStatus === 'absent' ? (
          <div className="alert alert-error" role="status">This session was finalized as absent.</div>
        ) : active ? (
          <form className="attendance-checkin" onSubmit={handleSubmit}>
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <label className="form-field">
              <span className="form-label">Class attendance password</span>
              <input
                type="password"
                className="form-control"
                autoComplete="off"
                maxLength="64"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter the password from your teacher"
                required
              />
            </label>
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit attendance'}
            </button>
          </form>
        ) : (
          <p className="form-help">This session is closed or the attendance window has expired.</p>
        )}
      </div>
    </article>
  );
};

const TeacherSessionForm = ({ courses, onCreated }) => {
  const [formData, setFormData] = useState({
    courseId: courses[0]?._id || '',
    title: '',
    attendancePassword: '',
    durationMinutes: '60'
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!formData.courseId && courses.length) {
      setFormData((current) => ({ ...current, courseId: courses[0]._id }));
    }
  }, [courses, formData.courseId]);

  const handleChange = (event) => {
    setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formData.courseId) {
      setError('Create or select one of your courses first.');
      return;
    }
    if (formData.attendancePassword.trim().length < 4) {
      setError('Choose an attendance password with at least 4 characters.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const course = courses.find((item) => item._id === formData.courseId);
      const session = await attendanceService.createSession({
        ...formData,
        title: formData.title.trim() || `${course?.courseCode || 'Class'} attendance`,
        durationMinutes: Number(formData.durationMinutes)
      });
      onCreated(session, formData.attendancePassword);
      setFormData((current) => ({
        ...current,
        title: '',
        attendancePassword: ''
      }));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Open an attendance session</h2>
          <p className="card-subtitle">Enrolled students can check in with your password.</p>
        </div>
        <span className="stat-icon"><Icon name="check" /></span>
      </div>
      {courses.length === 0 ? (
        <div className="empty-state">
          <div>
            <span className="empty-state-icon"><Icon name="book" /></span>
            <h3>No courses to take attendance for</h3>
            <p>Create a course first, then return here to open a class session.</p>
            <Link to="/courses" className="button button-primary" style={{ marginTop: 14 }}>Go to courses</Link>
          </div>
        </div>
      ) : (
        <form className="modal-content" onSubmit={handleSubmit}>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <div className="form-grid">
            <label className="form-field">
              <span className="form-label">Course / class *</span>
              <select className="form-control" name="courseId" value={formData.courseId} onChange={handleChange}>
                {courses.map((course) => (
                  <option key={course._id} value={course._id}>{course.courseCode} — {course.courseName}</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span className="form-label">Password validity *</span>
              <select className="form-control" name="durationMinutes" value={formData.durationMinutes} onChange={handleChange}>
                {[15, 30, 60, 90, 120].map((minutes) => (
                  <option key={minutes} value={minutes}>{minutes} minutes</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span className="form-label">Session label</span>
              <input className="form-control" name="title" value={formData.title} onChange={handleChange} maxLength="120" placeholder="e.g. Week 4 lecture" />
            </label>
            <label className="form-field">
              <span className="form-label">Attendance password *</span>
              <input className="form-control" type="password" name="attendancePassword" autoComplete="new-password" value={formData.attendancePassword} onChange={handleChange} minLength="4" maxLength="64" required />
            </label>
          </div>
          <p className="form-help">Only actively enrolled students can check in. The password is stored as a hash and cannot be retrieved later.</p>
          <div>
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? 'Opening session…' : 'Start class attendance'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

const Attendance = () => {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createdCode, setCreatedCode] = useState('');

  const refreshRoster = useCallback(async (sessionId, isRequestCurrent = () => true) => {
    if (isRequestCurrent()) setRosterLoading(true);
    try {
      const result = await attendanceService.getRecords(sessionId);
      if (!isRequestCurrent()) return;
      setRoster(result.students || []);
      if (result.session) {
        setSessions((current) => current.map((session) => session._id === sessionId
          ? { ...session, ...result.session }
          : session));
      }
      setError('');
    } catch (requestError) {
      if (isRequestCurrent()) setError(requestError);
    } finally {
      if (isRequestCurrent()) setRosterLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadPage = async () => {
      setLoading(true);
      setError('');
      try {
        const [sessionResult, courseResult] = await Promise.all([
          attendanceService.getSessions(),
          user?.role === 'teacher' || user?.role === 'admin'
            ? courseService.getCourses({
              limit: 100,
              ...(user?.role === 'teacher' ? { teacher_id: user._id } : {})
            })
            : Promise.resolve({ courses: [] })
        ]);
        if (active) {
          setSessions(sessionResult || []);
          setCourses(courseResult.courses || []);
        }
      } catch (requestError) {
        if (active) setError(requestError);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPage();
    return () => { active = false; };
  }, [user?._id, user?.role]);

  useEffect(() => {
    let active = true;
    if (!selectedSessionId || (user?.role !== 'teacher' && user?.role !== 'admin')) {
      setRoster([]);
      return () => {};
    }

    refreshRoster(selectedSessionId, () => active);

    return () => { active = false; };
  }, [selectedSessionId, user?.role, refreshRoster]);

  const presentCount = useMemo(
    () => sessions.filter((session) => session.attendanceStatus === 'present').length,
    [sessions]
  );
  const finalizedCount = sessions.filter((session) => (
    session.attendanceStatus === 'present' || session.attendanceStatus === 'absent'
  )).length;
  const attendanceRate = finalizedCount ? Math.round((presentCount / finalizedCount) * 100) : 0;
  const selectedSession = sessions.find((session) => session._id === selectedSessionId);

  const handleCheckedIn = (sessionId) => {
    setSessions((current) => current.map((session) => session._id === sessionId
      ? { ...session, attendanceStatus: 'present', checkedInAt: new Date().toISOString() }
      : session));
    setNotice('Your attendance has been recorded.');
    setError('');
  };

  const handleCreated = (session, password) => {
    setSessions((current) => [session, ...current]);
    setSelectedSessionId(session._id);
    setCreatedCode(password);
    setNotice('Session opened. Share the password with students enrolled in this course.');
    setError('');
  };

  const handleCloseSession = async () => {
    if (!selectedSession || !window.confirm('Close this session and mark students who did not check in as absent?')) return;
    try {
      await attendanceService.closeSession(selectedSession._id);
      setSessions((current) => current.map((session) => session._id === selectedSession._id
        ? { ...session, isOpen: false, closedAt: new Date().toISOString() }
        : session));
      setCreatedCode('');
      setNotice('Session closed. Students without a check-in are marked absent.');
      await refreshRoster(selectedSession._id);
    } catch (requestError) {
      setError(requestError);
    }
  };

  if (loading) {
    return <div className="page-shell"><div className="loading-state"><div><div className="spinner" />Loading attendance</div></div></div>;
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">Attendance management</p>
          <h1 className="page-title">{user?.role === 'teacher' ? 'Take attendance.' : 'Your attendance.'}</h1>
          <p className="page-description">
            {user?.role === 'teacher'
              ? 'Open a class session, share its password, and review student check-ins.'
              : 'View class attendance and check in using the password shared by your teacher.'}
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      {user?.role === 'student' ? (
        <>
          <section className="stat-grid" aria-label="Attendance summary">
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Sessions recorded</span><span className="stat-icon"><Icon name="calendar" /></span></div>
              <p className="stat-value">{sessions.length}</p>
              <p className="stat-note">Across your enrolled courses</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Present</span><span className="stat-icon"><Icon name="check" /></span></div>
              <p className="stat-value">{presentCount}</p>
              <p className="stat-note">Verified check-ins</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Attendance rate</span><span className="stat-icon"><Icon name="chart" /></span></div>
              <p className="stat-value">{attendanceRate}%</p>
              <p className="stat-note">Based on finalized sessions</p>
            </article>
            <article className="stat-card">
              <div className="stat-card-top"><span className="stat-label">Open now</span><span className="stat-icon"><Icon name="clock" /></span></div>
              <p className="stat-value">{sessions.filter(isSessionActive).length}</p>
              <p className="stat-note">Sessions accepting check-ins</p>
            </article>
          </section>
          {sessions.length ? (
            <div className="attendance-session-grid">
              {sessions.map((session) => (
                <StudentSessionCard key={session._id} session={session} onCheckedIn={handleCheckedIn} />
              ))}
            </div>
          ) : (
            <div className="card empty-state">
              <div><span className="empty-state-icon"><Icon name="calendar" /></span><h3>No attendance sessions yet</h3><p>When your teacher opens a class session, it will appear here.</p></div>
            </div>
          )}
        </>
      ) : user?.role === 'teacher' ? (
        <div className="attendance-layout">
          <div className="attendance-main-column">
            <TeacherSessionForm courses={courses} onCreated={handleCreated} />
            {createdCode && (
              <div className="attendance-code-card">
                <div>
                  <span className="eyebrow">Share with your class</span>
                  <p className="attendance-code">{createdCode}</p>
                  <p className="form-help">This code is shown only in your current browser session. Share it with students enrolled in the selected course.</p>
                </div>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(createdCode);
                      setNotice('Attendance password copied.');
                    } catch {
                      setError('Could not access the clipboard. Select and copy the password manually.');
                    }
                  }}
                >
                  Copy code
                </button>
              </div>
            )}
            {selectedSession && (
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Class roster</h2>
                    <p className="card-subtitle">{selectedSession.course?.courseCode} · {selectedSession.title}</p>
                  </div>
                  <div className="course-actions">
                    <span className="badge badge-success">{roster.filter((student) => student.status === 'present').length} present</span>
                    <button type="button" className="button button-secondary" onClick={() => refreshRoster(selectedSession._id)} disabled={rosterLoading}>
                      {rosterLoading ? 'Refreshing…' : 'Refresh'}
                    </button>
                    {isSessionActive(selectedSession) && (
                      <button type="button" className="button button-danger" onClick={handleCloseSession}>Close session</button>
                    )}
                  </div>
                </div>
                {rosterLoading ? (
                  <div className="loading-state"><div><div className="spinner" />Loading class roster</div></div>
                ) : roster.length ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Student</th><th>Status</th><th>Checked in</th></tr></thead>
                      <tbody>
                        {roster.map((student) => (
                          <tr key={student._id}>
                            <td><strong>{student.fullName}</strong><br /><span className="form-help">{student.email}</span></td>
                            <td><StatusBadge status={student.status} /></td>
                            <td>{student.checkedInAt ? new Date(student.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="empty-state"><div><h3>No active enrollments</h3><p>Students enrolled in this course will appear here.</p></div></div>
                )}
              </section>
            )}
          </div>

          <aside className="card attendance-session-list">
            <div className="card-header"><div><h2 className="card-title">Recent sessions</h2><p className="card-subtitle">Select a class to review its roster</p></div></div>
            <div className="session-list-items">
              {sessions.length ? sessions.map((session) => (
                <button
                  type="button"
                  key={session._id}
                  className={`session-list-item${selectedSessionId === session._id ? ' session-list-item-active' : ''}`}
                  onClick={() => {
                    setSelectedSessionId(session._id);
                    setCreatedCode('');
                  }}
                >
                  <span className="session-list-item-top"><strong>{session.course?.courseCode || 'Course'}</strong><StatusBadge status={isSessionActive(session) ? 'open' : 'closed'} /></span>
                  <span>{session.title}</span>
                  <small>{formatDate(session.sessionDate)} · {session.presentCount} present</small>
                </button>
              )) : <p className="empty-list-note">No sessions have been opened yet.</p>}
            </div>
          </aside>
        </div>
      ) : (
        <section className="card">
          <div className="card-header"><div><h2 className="card-title">Attendance sessions</h2><p className="card-subtitle">Read-only system oversight</p></div></div>
          {sessions.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Course</th><th>Session</th><th>Time</th><th>Present</th></tr></thead>
                <tbody>{sessions.map((session) => (
                  <tr key={session._id}><td><strong>{session.course?.courseCode}</strong> {session.course?.courseName}</td><td>{session.title}</td><td>{formatDate(session.sessionDate)}</td><td>{session.presentCount}</td></tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="empty-state"><div><span className="empty-state-icon"><Icon name="calendar" /></span><h3>No attendance sessions</h3><p>Sessions appear here after teachers open them.</p></div></div>}
        </section>
      )}
    </div>
  );
};

export default Attendance;
