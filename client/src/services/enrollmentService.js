import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const enrollmentService = {
  getEnrollments: async () => {
    try {
      const response = await axios.get(`${API_URL}/enrollments`);
      return response.data.enrollments;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to fetch enrollments';
    }
  },

  getTeacherRosters: async () => {
    try {
      const response = await axios.get(`${API_URL}/enrollments/my-course-rosters`);
      return response.data.rosters;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to fetch course rosters';
    }
  },

  enrollCourse: async (courseId) => {
    try {
      const response = await axios.post(`${API_URL}/enrollments`, {
        courseId
      });
      return response.data;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to enroll in course';
    }
  },

  unenrollCourse: async (enrollmentId) => {
    try {
      const response = await axios.delete(
        `${API_URL}/enrollments/${enrollmentId}`
      );
      return response.data;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to unenroll';
    }
  },

  assignGrade: async (enrollmentId, grade) => {
    try {
      const response = await axios.put(
        `${API_URL}/enrollments/${enrollmentId}/grade`,
        { grade }
      );
      return response.data;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to assign grade';
    }
  }
};

export default enrollmentService;
