import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import courseService from '../../services/courseService';
import enrollmentService from '../../services/enrollmentService';
import adminService from '../../services/adminService';
import authService from '../../services/authService';
import Icon from '../Common/Icon';
import CourseCard from './CourseCard';

const EMPTY_COURSE = {
  courseCode: '',
  courseName: '',
  description: '',
  credits: '3',
  semester: '1',
  schedule: '',
  classDays: [],
  classStartDate: '',
  classEndDate: '',
  classStartTime: '',
  classEndTime: '',
  capacity: '50',
  teacherId: ''
};

const CourseForm = ({ course, onClose, onSave, saving, error, userRole, teachers }) => {
  const [values, setValues] = useState(course ? {
    courseCode: course.courseCode || '',
    courseName: course.courseName || '',
    description: course.description || '',
    credits: String(course.credits || 3),
    semester: String(course.semester || 1),
    schedule: course.schedule || '',
    classDays: course.classDays || [],
    classStartDate: course.classStartDate || '',
    classEndDate: course.classEndDate || '',
    classStartTime: course.classStartTime?.slice(0, 5) || '',
    classEndTime: course.classEndTime?.slice(0, 5) || '',
    capacity: String(course.capacity || 50),
    teacherId: course.teacherId?._id || ''
  } : EMPTY_COURSE);
  const [validationError, setValidationError] = useState('');
  const isEditing = Boolean(course);
  const isAdmin = userRole === 'admin';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setValidationError('');
  };

  const toggleClassDay = (day) => {
    setValues((current) => ({
      ...current,
      classDays: current.classDays.includes(day)
        ? current.classDays.filter((selectedDay) => selectedDay !== day)
        : [...current.classDays, day]
    }));
    setValidationError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const name = values.courseName.trim();
    const description = values.description.trim();
    const code = values.courseCode.trim();
    const credits = Number(values.credits);
    const semester = Number(values.semester);
    const capacity = Number(values.capacity);

    if (!name || !description || (!isEditing && !code)) {
      setValidationError('Complete all required fields before saving.');
      return;
    }
    if (!isEditing && !/^[a-zA-Z0-9-]{2,20}$/.test(code)) {
      setValidationError('Use 2–20 letters, numbers, or hyphens for the course code.');
      return;
    }
    if (!Number.isInteger(credits) || credits < 1 || credits > 4) {
      setValidationError('Credits must be a whole number between 1 and 4.');
      return;
    }
    if (!isEditing && (!Number.isInteger(semester) || semester < 1 || semester > 8)) {
      setValidationError('Semester must be a whole number between 1 and 8.');
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 5000) {
      setValidationError('Capacity must be a whole number between 1 and 5,000.');
      return;
    }
    if (isEditing && capacity < (Number(course.currentEnrollment) || 0)) {
      setValidationError('Capacity cannot be lower than the current enrollment.');
      return;
    }
    if (values.schedule.trim().length > 100) {
      setValidationError('Schedule must be 100 characters or fewer.');
      return;
    }
    if (isAdmin && !values.teacherId) {
      setValidationError('Select an active teacher for this course.');
      return;
    }
    const hasClassSchedule = values.classDays.length > 0
      || values.classStartDate
      || values.classEndDate
      || values.classStartTime
      || values.classEndTime;
    if (hasClassSchedule && (
      !values.classDays.length
      || !values.classStartDate
      || !values.classEndDate
      || !values.classStartTime
      || !values.classEndTime
      || values.classStartDate > values.classEndDate
      || values.classStartTime >= values.classEndTime
    )) {
      setValidationError('Choose class weekdays, a valid date range, and a start and end time.');
      return;
    }

    const courseData = {
      courseCode: code.toUpperCase(),
      courseName: name,
      description,
      credits,
      semester,
      capacity
    };
    if (isAdmin) {
      courseData.teacherId = values.teacherId;
    } else {
      Object.assign(courseData, {
        schedule: values.schedule.trim(),
        classDays: values.classDays,
        classStartDate: values.classStartDate || null,
        classEndDate: values.classEndDate || null,
        classStartTime: values.classStartTime || null,
        classEndTime: values.classEndTime || null
      });
    }
    await onSave(courseData);
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="course-form-title">
        <div className="modal-header">
          <div>
            <h2 id="course-form-title">{isEditing ? 'Edit course' : 'Create a course'}</h2>
            <p>{isAdmin
              ? 'Manage course details and assign a faculty member. The assigned teacher manages scheduling.'
              : isEditing ? 'Update course details and schedule.' : 'Add a course to the active catalog.'}</p>
          </div>
          <button type="button" className="icon-button modal-close" aria-label="Close dialog" disabled={saving} onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-content">
            {(validationError || error) && (
              <div className="alert alert-error" role="alert">{validationError || error}</div>
            )}
            <div className="form-grid">
              <label className="form-field">
                <span className="form-label">Course code *</span>
                <input className="form-control" name="courseCode" value={values.courseCode} onChange={handleChange} maxLength="20" required disabled={isEditing} />
                {isEditing && <span className="form-help">Course code cannot be changed after creation.</span>}
              </label>
              <label className="form-field">
                <span className="form-label">Course name *</span>
                <input className="form-control" name="courseName" value={values.courseName} onChange={handleChange} maxLength="120" required />
              </label>
              {isAdmin && (
                <label className="form-field form-field-full">
                  <span className="form-label">Assigned teacher *</span>
                  <select className="form-control" name="teacherId" value={values.teacherId} onChange={handleChange} required>
                    <option value="">{teachers.length ? 'Select an active teacher' : 'No active teachers available'}</option>
                    {teachers.map((teacher) => (
                      <option key={teacher._id} value={teacher._id}>{teacher.fullName} - {teacher.email}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="form-field">
                <span className="form-label">Credits *</span>
                <select className="form-control" name="credits" value={values.credits} onChange={handleChange}>
                  {[1, 2, 3, 4].map((credit) => <option key={credit} value={credit}>{credit} credits</option>)}
                </select>
              </label>
              <label className="form-field">
                <span className="form-label">Semester *</span>
                <select className="form-control" name="semester" value={values.semester} onChange={handleChange} disabled={isEditing}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => <option key={semester} value={semester}>Semester {semester}</option>)}
                </select>
                {isEditing && <span className="form-help">Semester changes are not supported by the current API.</span>}
              </label>
              <label className="form-field">
                <span className="form-label">Capacity *</span>
                <input className="form-control" type="number" name="capacity" min="1" max="5000" step="1" value={values.capacity} onChange={handleChange} required />
              </label>
              {!isAdmin && (
                <>
                  <label className="form-field">
                    <span className="form-label">Schedule notes</span>
                    <input className="form-control" name="schedule" value={values.schedule} onChange={handleChange} maxLength="100" placeholder="e.g. Mon / Wed, 10:00 AM" />
                  </label>
                  <div className="form-field form-field-full">
                    <div className="calendar-schedule-label">
                      <span className="form-label">Recurring weekly class times (optional)</span>
                      <button
                        type="button"
                        className="calendar-clear-schedule"
                        onClick={() => setValues((current) => ({
                          ...current,
                          classDays: [],
                          classStartDate: '',
                          classEndDate: '',
                          classStartTime: '',
                          classEndTime: ''
                        }))}
                      >
                        Clear schedule
                      </button>
                    </div>
                    <div className="calendar-day-options">
                      {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => (
                        <label className="calendar-day-option" key={day}>
                          <input
                            type="checkbox"
                            checked={values.classDays.includes(index)}
                            onChange={() => toggleClassDay(index)}
                          />
                          <span>{day.slice(0, 3)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <label className="form-field">
                    <span className="form-label">Classes start date</span>
                    <input className="form-control" type="date" name="classStartDate" value={values.classStartDate} onChange={handleChange} />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Classes end date</span>
                    <input className="form-control" type="date" name="classEndDate" value={values.classEndDate} onChange={handleChange} />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Class start time</span>
                    <input className="form-control" type="time" name="classStartTime" value={values.classStartTime} onChange={handleChange} />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Class end time</span>
                    <input className="form-control" type="time" name="classEndTime" value={values.classEndTime} onChange={handleChange} />
                  </label>
                </>
              )}
              <label className="form-field form-field-full">
                <span className="form-label">Description *</span>
                <textarea className="form-control" name="description" value={values.description} onChange={handleChange} maxLength="2000" rows="4" required />
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="button button-secondary" disabled={saving} onClick={onClose}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving || (isAdmin && !teachers.length)}>
              {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create course'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

const CourseList = () => {
  const { user } = useAuth();
  const [assignedSemester, setAssignedSemester] = useState(null);
  const [assignedSemesterLoaded, setAssignedSemesterLoaded] = useState(user?.role !== 'student');
  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([]);
  const [teacherRosters, setTeacherRosters] = useState({});
  const [rostersLoading, setRostersLoading] = useState(false);
  const [rosterError, setRosterError] = useState('');
  const [filters, setFilters] = useState({ search: '', semester: '', sort: 'courseName' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingCourse, setEditingCourse] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [teachersLoading, setTeachersLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [busyCourse, setBusyCourse] = useState('');
  const canManage = user?.role === 'teacher' || user?.role === 'admin';

  useEffect(() => {
    let active = true;
    if (user?.role !== 'student') {
      setAssignedSemester(null);
      setAssignedSemesterLoaded(true);
      return () => { active = false; };
    }

    setAssignedSemesterLoaded(false);
    authService.getProfile()
      .then((profile) => {
        if (active) setAssignedSemester(profile.semester || null);
      })
      .catch((requestError) => {
        if (active) setError(requestError);
      })
      .finally(() => {
        if (active) setAssignedSemesterLoaded(true);
      });

    return () => { active = false; };
  }, [user?._id, user?.role]);

  useEffect(() => {
    let active = true;
    if (user?.role !== 'admin') return () => {};

    setTeachersLoading(true);
    adminService.getTeachers()
      .then((result) => {
        if (active) setTeachers(result.filter((teacher) => teacher.isActive));
      })
      .catch((requestError) => {
        if (active) setError(requestError);
      })
      .finally(() => {
        if (active) setTeachersLoading(false);
      });

    return () => { active = false; };
  }, [user?.role]);

  useEffect(() => {
    let active = true;
    if (user?.role !== 'teacher') {
      setTeacherRosters({});
      setRostersLoading(false);
      setRosterError('');
      return () => { active = false; };
    }

    setRostersLoading(true);
    setRosterError('');
    enrollmentService.getTeacherRosters()
      .then((rosters) => {
        if (active) {
          setTeacherRosters(Object.fromEntries(rosters.map((roster) => [roster.courseId, roster.students])));
        }
      })
      .catch((requestError) => {
        if (active) setRosterError(requestError);
      })
      .finally(() => {
        if (active) setRostersLoading(false);
      });

    return () => { active = false; };
  }, [user?._id, user?.role]);

  useEffect(() => {
    let active = true;
    if (user?.role === 'student' && !assignedSemesterLoaded) return () => { active = false; };
    if (user?.role === 'student' && !assignedSemester) {
      setCourses([]);
      setLoading(false);
      return () => { active = false; };
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const query = { ...filters, limit: 100 };
        if (user?.role === 'student') query.semester = assignedSemester;
        if (user?.role === 'teacher') query.teacher_id = user._id;
        const result = await courseService.getCourses(query);
        if (active) setCourses(result.courses || []);
      } catch (requestError) {
        if (active) setError(requestError);
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [filters, assignedSemester, assignedSemesterLoaded, user?._id, user?.role]);

  useEffect(() => {
    let active = true;
    if (user?.role !== 'student') return () => {};

    enrollmentService.getEnrollments()
      .then((items) => {
        if (active) {
          setEnrolledCourseIds(items.map((item) => item.courseId?._id || item.courseId).filter(Boolean));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError);
      });

    return () => { active = false; };
  }, [user?._id, user?.role]);

  const updateFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setNotice('');
  };

  const handleEnroll = async (courseId) => {
    setBusyCourse(courseId);
    setError('');
    setNotice('');
    try {
      await enrollmentService.enrollCourse(courseId);
      setEnrolledCourseIds((current) => current.includes(courseId) ? current : [...current, courseId]);
      setCourses((current) => current.map((course) => course._id === courseId
        ? { ...course, currentEnrollment: course.currentEnrollment + 1 }
        : course));
      setNotice('You are enrolled. Your course is now available on the overview page.');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusyCourse('');
    }
  };

  const openCreateForm = () => {
    setEditingCourse(null);
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (course) => {
    setEditingCourse(course);
    setFormError('');
    setShowForm(true);
  };

  const handleSave = async (data) => {
    setSaving(true);
    setFormError('');
    try {
      let savedCourse;
      if (editingCourse) {
        savedCourse = await courseService.updateCourse(editingCourse._id, data);
        setCourses((current) => current.map((item) => item._id === editingCourse._id ? savedCourse : item));
        setNotice('Course details updated.');
      } else {
        savedCourse = await courseService.createCourse(data);
        setCourses((current) => [...current, savedCourse]);
        setNotice('Course added to the catalog.');
      }
      setShowForm(false);
      setEditingCourse(null);
      try {
        const query = { ...filters, limit: 100 };
        if (user?.role === 'teacher') query.teacher_id = user._id;
        const result = await courseService.getCourses(query);
        setCourses(result.courses || []);
      } catch (refreshError) {
        setError(refreshError);
      }
    } catch (requestError) {
      setFormError(requestError);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (course) => {
    if (!window.confirm(`Remove ${course.courseCode} — ${course.courseName}? This cannot be undone.`)) return;
    setBusyCourse(course._id);
    setError('');
    setNotice('');
    try {
      await courseService.deleteCourse(course._id);
      setCourses((current) => current.filter((item) => item._id !== course._id));
      setNotice(`${course.courseCode} was removed.`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusyCourse('');
    }
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header-copy">
          <p className="eyebrow">{canManage ? 'Course administration' : 'Explore and enroll'}</p>
          <h1 className="page-title">{canManage ? 'Course workspace' : 'Course catalog'}</h1>
          <p className="page-description">
            {canManage
              ? 'Keep course details, schedules, and available seats up to date.'
              : 'Find a course that fits your academic plan and track its available capacity.'}
          </p>
        </div>
        {canManage && (
          <button type="button" className="button button-primary" disabled={user?.role === 'admin' && teachersLoading} onClick={openCreateForm}>
            <Icon name="plus" size={16} /> Add course
          </button>
        )}
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {user?.role === 'teacher' && rosterError && (
        <div className="alert alert-error" role="alert">
          Student rosters could not be loaded: {rosterError}
        </div>
      )}

      <div className="course-list-toolbar">
        <label className="search-control">
          <Icon name="search" size={17} />
          <input
            type="search"
            className="form-control"
            placeholder="Search by course name or code"
            aria-label="Search courses"
            value={filters.search}
            onChange={(event) => updateFilter('search', event.target.value)}
          />
        </label>
        <select
          className="form-control"
          aria-label="Filter by semester"
          value={user?.role === 'student' ? assignedSemester || '' : filters.semester}
          onChange={(event) => updateFilter('semester', event.target.value)}
          disabled={user?.role === 'student'}
        >
          {user?.role !== 'student' && <option value="">All semesters</option>}
          {user?.role === 'student' && !assignedSemester && <option value="">Semester not assigned</option>}
          {(user?.role === 'student' && assignedSemester
            ? [assignedSemester]
            : [1, 2, 3, 4, 5, 6, 7, 8]).map((semester) => (
            <option key={semester} value={semester}>Semester {semester}</option>
          ))}
        </select>
        <select
          className="form-control"
          aria-label="Sort courses"
          value={filters.sort}
          onChange={(event) => updateFilter('sort', event.target.value)}
        >
          <option value="courseName">Name, A–Z</option>
          <option value="courseCode">Course code</option>
          <option value="semester">Semester</option>
          <option value="-createdAt">Recently added</option>
        </select>
      </div>

      {loading ? (
        <div className="card"><div className="loading-state"><div><div className="spinner" />Loading courses</div></div></div>
      ) : courses.length === 0 ? (
        <div className="card empty-state">
          <div>
            <span className="empty-state-icon"><Icon name="search" /></span>
            <h3>No courses found</h3>
            <p>{user?.role === 'student' && !assignedSemester
              ? 'An administrator must assign your semester before you can browse or enroll in courses.'
              : filters.search || filters.semester
                ? 'Try adjusting your search or semester filter.'
                : 'Courses will appear here once they are added to the catalog.'}</p>
          </div>
        </div>
      ) : (
        <div className="course-grid">
          {courses.map((course) => (
            <CourseCard
              key={course._id}
              course={course}
              isEnrolled={enrolledCourseIds.includes(course._id)}
              userRole={user?.role}
              students={teacherRosters[course._id] || []}
              rostersLoading={rostersLoading}
              busy={busyCourse === course._id}
              onEnroll={handleEnroll}
              onEdit={openEditForm}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {showForm && (
        <CourseForm
          course={editingCourse}
          onClose={() => {
            if (!saving) {
              setShowForm(false);
              setEditingCourse(null);
            }
          }}
          onSave={handleSave}
          saving={saving}
          error={formError}
          userRole={user?.role}
          teachers={teachers}
        />
      )}
    </div>
  );
};

export default CourseList;
