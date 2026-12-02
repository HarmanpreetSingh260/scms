const express = require('express');
const {
  getAllStudents,
  getAllTeachers,
  getStatistics,
  getAcademicOverview,
  getUserDetails,
  assignStudentSemester,
  assignStudentToCourse,
  assignCourseToTeacher,
  updateUserRole,
  deleteUser
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/students', getAllStudents);
router.get('/teachers', getAllTeachers);
router.get('/statistics', getStatistics);
router.get('/academic-overview', getAcademicOverview);
router.get('/users/:id/details', getUserDetails);
router.put('/students/:studentId/semester', assignStudentSemester);
router.post('/enrollments', assignStudentToCourse);
router.put('/teachers/:teacherId/courses/:courseId', assignCourseToTeacher);
router.put('/users/:id/role', updateUserRole);
router.delete('/users/:id', deleteUser);

module.exports = router;
