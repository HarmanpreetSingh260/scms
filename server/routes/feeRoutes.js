const express = require('express');
const {
  getStudentFees,
  submitPayment,
  getAdminFeeOverview,
  updateSemesterFee,
  reviewPayment
} = require('../controllers/feeController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, authorize('student'), getStudentFees);
router.get('/admin/overview', protect, authorize('admin'), getAdminFeeOverview);
router.put('/admin/semesters/:semester', protect, authorize('admin'), updateSemesterFee);
router.put('/admin/payments/:paymentId/review', protect, authorize('admin'), reviewPayment);
router.post('/:semester/payments', protect, authorize('student'), submitPayment);

module.exports = router;
