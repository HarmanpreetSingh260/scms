import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import calendarService from '../../services/calendarService';
import Icon from '../Common/Icon';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_LABEL = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

const dateKey = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0')
].join('-');

const parseDateKey = (value) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const makeMonthGrid = (month) => {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - firstDay.getDay());
  return Array.from({ length: 42 }, (_, index) => (
    new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index)
  ));
};

const toLocalDateTimeInput = (date) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

const meetingItems = (courses, days) => courses.flatMap((course) => {
  if (!course.classDays?.length || !course.classStartDate || !course.classEndDate) return [];
  const start = parseDateKey(course.classStartDate);
  const end = parseDateKey(course.classEndDate);
  const items = [];

  days.forEach((day) => {
    const key = dateKey(day);
    if (key < course.classStartDate || key > course.classEndDate || !course.classDays.includes(day.getDay())) return;

    const [startHour, startMinute] = course.classStartTime.slice(0, 5).split(':').map(Number);
    const [endHour, endMinute] = course.classEndTime.slice(0, 5).split(':').map(Number);
    const startsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), startHour, startMinute);
    const endsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), endHour, endMinute);
    if (day < start || day > end) return;

    items.push({
      id: `${course._id}-${key}`,
      kind: 'class',
      title: `${course.courseCode} class`,
      courseName: course.courseName,
      startsAt,
      endsAt,
      description: course.schedule || ''
    });
  });
  return items;
});

const CalendarItemForm = ({ mode, courses, onClose, onCreated }) => {
  const [values, setValues] = useState({
    courseId: courses[0]?._id || '',
    title: '',
    description: '',
    eventType: 'event',
    startsAt: '',
    endsAt: '',
    dueAt: ''
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChange = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!values.courseId) {
      setError('Select a course first.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (mode === 'event') {
        await calendarService.createEvent({
          courseId: values.courseId,
          title: values.title.trim(),
          description: values.description.trim(),
          eventType: values.eventType,
          startsAt: new Date(values.startsAt).toISOString(),
          endsAt: new Date(values.endsAt).toISOString()
        });
      } else {
        await calendarService.createAssignment({
          courseId: values.courseId,
          title: values.title.trim(),
          description: values.description.trim(),
          dueAt: new Date(values.dueAt).toISOString()
        });
      }
      onCreated();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSaving(false);
    }
  };

  const isEvent = mode === 'event';
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="calendar-form-title">
        <div className="modal-header">
          <div>
            <h2 id="calendar-form-title">{isEvent ? 'Schedule a course event' : 'Set an assignment deadline'}</h2>
            <p>Enrolled students will see this on their calendar and in-app notifications.</p>
          </div>
          <button type="button" className="icon-button modal-close" aria-label="Close dialog" disabled={saving} onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-content">
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <div className="form-grid">
              <label className="form-field form-field-full">
                <span className="form-label">Course *</span>
                <select className="form-control" name="courseId" value={values.courseId} onChange={handleChange} required>
                  {courses.map((course) => (
                    <option key={course._id} value={course._id}>{course.courseCode} — {course.courseName}</option>
                  ))}
                </select>
              </label>
              <label className="form-field form-field-full">
                <span className="form-label">{isEvent ? 'Event title *' : 'Assignment title *'}</span>
                <input className="form-control" name="title" value={values.title} onChange={handleChange} maxLength="160" placeholder={isEvent ? 'e.g. MSE practical exam' : 'e.g. Lab report 2'} required />
              </label>
              {isEvent && (
                <label className="form-field">
                  <span className="form-label">Event type</span>
                  <select className="form-control" name="eventType" value={values.eventType} onChange={handleChange}>
                    <option value="event">Event</option>
                    <option value="exam">Exam</option>
                    <option value="practical">Practical exam</option>
                    <option value="other">Other</option>
                  </select>
                </label>
              )}
              {isEvent ? (
                <>
                  <label className="form-field">
                    <span className="form-label">Starts *</span>
                    <input className="form-control" type="datetime-local" name="startsAt" min={toLocalDateTimeInput(new Date())} value={values.startsAt} onChange={handleChange} required />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Ends *</span>
                    <input className="form-control" type="datetime-local" name="endsAt" min={values.startsAt || toLocalDateTimeInput(new Date())} value={values.endsAt} onChange={handleChange} required />
                  </label>
                </>
              ) : (
                <label className="form-field form-field-full">
                  <span className="form-label">Assignment deadline *</span>
                  <input className="form-control" type="datetime-local" name="dueAt" min={toLocalDateTimeInput(new Date())} value={values.dueAt} onChange={handleChange} required />
                </label>
              )}
              <label className="form-field form-field-full">
                <span className="form-label">Details</span>
                <textarea className="form-control" name="description" rows="3" maxLength={isEvent ? 2000 : 4000} value={values.description} onChange={handleChange} />
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="button button-secondary" disabled={saving} onClick={onClose}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving || !courses.length}>
              {saving ? 'Saving…' : isEvent ? 'Schedule event' : 'Set deadline'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

const Calendar = () => {
  const { user } = useAuth();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [calendarData, setCalendarData] = useState({
    courses: [],
    events: [],
    assignments: [],
    attendanceSessions: [],
    feeDeadlines: []
  });
  const [selectedCourseId, setSelectedCourseId] = useState('all');
  const [formMode, setFormMode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const days = useMemo(() => makeMonthGrid(month), [month]);

  useEffect(() => {
    let active = true;
    const loadCalendar = async () => {
      setLoading(true);
      setError('');
      const from = new Date(days[0].getFullYear(), days[0].getMonth(), days[0].getDate());
      const lastDay = days[days.length - 1];
      const to = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() + 1);
      try {
        const result = await calendarService.getCalendar(from.toISOString(), to.toISOString());
        if (active) setCalendarData(result);
      } catch (requestError) {
        if (active) setError(requestError);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadCalendar();
    return () => { active = false; };
  }, [days, refreshKey]);

  const items = useMemo(() => {
    const courseMatches = (courseId) => selectedCourseId === 'all' || courseId === selectedCourseId;
    const courses = calendarData.courses.filter((course) => courseMatches(course._id));
    const meetings = meetingItems(courses, days);
    const events = calendarData.events.filter((event) => courseMatches(event.courseId)).map((event) => ({
      id: event._id,
      kind: event.eventType === 'exam' || event.eventType === 'practical' ? 'exam' : 'event',
      title: event.title,
      courseName: event.course?.courseName,
      startsAt: new Date(event.startsAt),
      endsAt: new Date(event.endsAt),
      description: event.description
    }));
    const assignments = calendarData.assignments.filter((assignment) => courseMatches(assignment.courseId)).map((assignment) => ({
      id: assignment._id,
      kind: 'assignment',
      title: assignment.title,
      courseName: assignment.course?.courseName,
      startsAt: new Date(assignment.dueAt),
      description: assignment.description
    }));
    const attendanceSessions = calendarData.attendanceSessions
      .filter((session) => courseMatches(session.courseId))
      .map((session) => ({
        id: session._id,
        kind: 'attendance',
        title: `${session.title} attendance deadline`,
        courseName: session.course?.courseName,
        startsAt: new Date(session.expiresAt),
        description: 'Attendance window closes'
      }));
    const feeDeadlines = calendarData.feeDeadlines.map((fee) => ({
      id: `semester-${fee.semester}-fee-${fee.dueAt}`,
      kind: 'fee',
      title: `Semester ${fee.semester} fee deadline`,
      startsAt: new Date(fee.dueAt),
      description: `Fee amount: ${new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR'
      }).format(Number(fee.amount))}`
    }));

    return [...meetings, ...events, ...assignments, ...attendanceSessions, ...feeDeadlines]
      .sort((a, b) => a.startsAt - b.startsAt);
  }, [calendarData, days, selectedCourseId]);

  const itemsByDate = useMemo(() => items.reduce((grouped, item) => {
    const key = dateKey(item.startsAt);
    grouped[key] = [...(grouped[key] || []), item];
    return grouped;
  }, {}), [items]);

  const selectedItems = itemsByDate[selectedDate] || [];
  const canManage = user?.role === 'teacher';

  const changeMonth = (offset) => {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(nextMonth);
    setSelectedDate(dateKey(nextMonth));
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">Campus schedule</p>
          <h1 className="page-title">Calendar</h1>
          <p className="page-description">Course meetings, events, fee due dates, attendance deadlines, and assignments in one place.</p>
        </div>
        {canManage && (
          <div className="course-actions">
            <button type="button" className="button button-secondary" disabled={loading || !calendarData.courses.length} onClick={() => setFormMode('assignment')}>
              <Icon name="clock" size={16} /> Add assignment
            </button>
            <button type="button" className="button button-primary" disabled={loading || !calendarData.courses.length} onClick={() => setFormMode('event')}>
              <Icon name="plus" size={16} /> Add event
            </button>
          </div>
        )}
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!loading && !error && !calendarData.courses.length && (
        <p className="calendar-course-help">
          {canManage ? 'Create or activate a course in ' : 'Enroll in an active course from '}
          <Link to="/courses">Courses</Link>
          {canManage ? ' before scheduling events or deadlines.' : ' to view its schedule.'}
        </p>
      )}

      <section className="card calendar-card">
        <div className="card-header calendar-header">
          <div className="calendar-month-controls">
            <button type="button" className="icon-button" aria-label="Previous month" onClick={() => changeMonth(-1)}>
              <Icon name="arrow" className="calendar-previous-icon" />
            </button>
            <h2 className="card-title">{MONTH_LABEL.format(month)}</h2>
            <button type="button" className="icon-button" aria-label="Next month" onClick={() => changeMonth(1)}>
              <Icon name="arrow" />
            </button>
            <button type="button" className="button button-secondary" onClick={() => {
              const today = new Date();
              const first = new Date(today.getFullYear(), today.getMonth(), 1);
              setMonth(first);
              setSelectedDate(dateKey(today));
            }}>Today</button>
            <button type="button" className="button button-secondary" onClick={() => setRefreshKey((current) => current + 1)}>
              Refresh
            </button>
          </div>
          <div className="calendar-legend">
            <span className="calendar-legend-item"><i className="calendar-dot calendar-dot-class" /> Class</span>
            <span className="calendar-legend-item"><i className="calendar-dot calendar-dot-event" /> Event / exam</span>
            <span className="calendar-legend-item"><i className="calendar-dot calendar-dot-assignment" /> Assignment</span>
            <span className="calendar-legend-item"><i className="calendar-dot calendar-dot-attendance" /> Attendance</span>
            <span className="calendar-legend-item"><i className="calendar-dot calendar-dot-fee" /> Fee deadline</span>
          </div>
          <label className="calendar-course-filter">
            <span>Course</span>
            <select
              className="form-control"
              aria-label="Filter calendar by course"
              value={calendarData.courses.length ? selectedCourseId : ''}
              disabled={!calendarData.courses.length}
              onChange={(event) => setSelectedCourseId(event.target.value)}
            >
              {calendarData.courses.length ? (
                <>
                  <option value="all">All courses</option>
                  {calendarData.courses.map((course) => (
                    <option key={course._id} value={course._id}>{course.courseCode} - {course.courseName}</option>
                  ))}
                </>
              ) : (
                <option value="">{loading ? 'Loading courses...' : 'No courses available'}</option>
              )}
            </select>
          </label>
        </div>

        <div className="calendar-grid" role="grid" aria-label="Monthly calendar">
          {WEEKDAYS.map((day) => <div className="calendar-weekday" key={day}>{day.slice(0, 3)}</div>)}
          {days.map((day) => {
            const key = dateKey(day);
            const dayItems = itemsByDate[key] || [];
            return (
              <div
                className={`calendar-day${day.getMonth() === month.getMonth() ? '' : ' calendar-day-outside'}${key === selectedDate ? ' calendar-day-selected' : ''}`}
                key={key}
                role="gridcell"
                aria-selected={key === selectedDate}
              >
                <button type="button" className="calendar-date" onClick={() => setSelectedDate(key)}>
                  {day.getDate()}
                </button>
                <div className="calendar-day-items">
                  {dayItems.slice(0, 3).map((item) => (
                    <div className={`calendar-item calendar-item-${item.kind}`} key={item.id} title={`${item.title}${item.courseName ? ` — ${item.courseName}` : ''}`}>
                      <time>{item.startsAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                      <span>{item.title}</span>
                    </div>
                  ))}
                  {dayItems.length > 3 && <span className="calendar-more">+{dayItems.length - 3} more</span>}
                </div>
              </div>
            );
          })}
        </div>
        {loading && <div className="calendar-loading">Updating calendar…</div>}
      </section>

      <section className="card calendar-agenda">
        <div className="card-header">
          <div>
            <h2 className="card-title">{parseDateKey(selectedDate).toLocaleDateString([], { dateStyle: 'full' })}</h2>
            <p className="card-subtitle">Schedule and deadlines for this day</p>
          </div>
        </div>
        {selectedItems.length === 0 ? (
          <div className="empty-state calendar-empty-state">
            <div><span className="empty-state-icon"><Icon name="calendar" /></span><h3>No items scheduled</h3><p>Events, class meetings, fee due dates, attendance deadlines, and assignments for this date will appear here.</p></div>
          </div>
        ) : (
          <div className="calendar-agenda-list">
            {selectedItems.map((item) => (
              <article className={`calendar-agenda-item calendar-agenda-${item.kind}`} key={item.id}>
                <div className="calendar-agenda-time">
                  <strong>{item.startsAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                  {item.endsAt && <span>to {item.endsAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
                </div>
                <div>
                  <span className="calendar-item-type">{item.kind === 'class'
                    ? 'Class'
                    : item.kind === 'assignment'
                      ? 'Assignment deadline'
                      : item.kind === 'attendance'
                        ? 'Attendance deadline'
                        : item.kind === 'fee'
                          ? 'Fee deadline'
                          : item.kind === 'exam'
                            ? 'Exam / practical'
                            : 'Course event'}</span>
                  <h3>{item.title}</h3>
                  {item.courseName && <p>{item.courseName}</p>}
                  {item.description && <p>{item.description}</p>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {formMode && (
        <CalendarItemForm
          mode={formMode}
          courses={calendarData.courses}
          onClose={() => setFormMode('')}
          onCreated={() => {
            setFormMode('');
            setRefreshKey((current) => current + 1);
          }}
        />
      )}
    </div>
  );
};

export default Calendar;
