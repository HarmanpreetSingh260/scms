const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const formatCourseSchedule = (course) => {
  if (!course?.classDays?.length) {
    return course?.schedule || 'To be announced';
  }

  const days = [...course.classDays].sort((a, b) => a - b).map((day) => WEEKDAYS[day]).join(', ');
  const startTime = course.classStartTime?.slice(0, 5);
  const endTime = course.classEndTime?.slice(0, 5);
  return `${days} · ${startTime}–${endTime} · ${course.classStartDate} to ${course.classEndDate}`;
};
