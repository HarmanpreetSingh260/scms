const express = require('express');
const {
  getEnrollments,
  getTeacherRosters,
  enrollCourse,
  unenrollCourse,
  assignGrade
} = require('../controllers/enrollmentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, getEnrollments);
router.get('/my-course-rosters', protect, authorize('teacher'), getTeacherRosters);
router.post('/', protect, authorize('student'), enrollCourse);
router.delete('/:id', protect, unenrollCourse);
router.put('/:id/grade', protect, authorize('teacher', 'admin'), assignGrade);

module.exports = router;
