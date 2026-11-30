const express = require('express');
const {
  getCalendar,
  createEvent,
  createAssignment
} = require('../controllers/calendarController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.get('/', getCalendar);
router.post('/events', authorize('teacher'), createEvent);
router.post('/assignments', authorize('teacher'), createAssignment);

module.exports = router;
