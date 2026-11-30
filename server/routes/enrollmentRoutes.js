const express = require('express');
const {
  getEnrollments,
  enrollCourse,
  unenrollCourse,
  assignGrade
} = require('../controllers/enrollmentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, getEnrollments);
router.post('/', protect, authorize('student'), enrollCourse);
router.delete('/:id', protect, unenrollCourse);
router.put('/:id/grade', protect, authorize('teacher', 'admin'), assignGrade);

module.exports = router;
