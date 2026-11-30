const express = require('express');
const {
  getSessions,
  createSession,
  checkIn,
  getSessionRecords,
  closeSession
} = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.get('/sessions', getSessions);
router.post('/sessions', authorize('teacher'), createSession);
router.get('/sessions/:id/records', authorize('teacher', 'admin'), getSessionRecords);
router.post('/sessions/:id/check-in', authorize('student'), checkIn);
router.post('/sessions/:id/close', authorize('teacher'), closeSession);

module.exports = router;
