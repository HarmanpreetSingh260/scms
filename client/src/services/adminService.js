import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getErrorMessage = (error, fallback) => (
  error.response?.data?.message || error.message || fallback
);

const adminService = {
  getStatistics: async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/statistics`);
      return response.data.statistics;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load system statistics');
    }
  },

  getAcademicOverview: async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/academic-overview`);
      return response.data.academicOverview;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load academic overview');
    }
  },

  getUserDetails: async (userId) => {
    try {
      const response = await axios.get(`${API_URL}/admin/users/${userId}/details`);
      return response.data.details;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load user details');
    }
  },

  assignStudentToCourse: async (studentId, courseId, semester) => {
    try {
      const response = await axios.post(`${API_URL}/admin/enrollments`, { studentId, courseId, semester });
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to assign student to course');
    }
  },

  assignStudentSemester: async (studentId, semester) => {
    try {
      const response = await axios.put(`${API_URL}/admin/students/${studentId}/semester`, { semester });
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to assign student semester');
    }
  },

  assignCourseToTeacher: async (teacherId, courseId) => {
    try {
      const response = await axios.put(`${API_URL}/admin/teachers/${teacherId}/courses/${courseId}`);
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to assign course to teacher');
    }
  },

  getStudents: async (search = '') => {
    try {
      const response = await axios.get(`${API_URL}/admin/students`, {
        params: { search, limit: 100 }
      });
      return response.data.students;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load students');
    }
  },

  getTeachers: async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/teachers`);
      return response.data.teachers;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load teachers');
    }
  },

  updateUserRole: async (userId, role) => {
    try {
      const response = await axios.put(`${API_URL}/admin/users/${userId}/role`, { role });
      return response.data.user;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to update user role');
    }
  },

  deleteUser: async (userId) => {
    try {
      const response = await axios.delete(`${API_URL}/admin/users/${userId}`);
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to remove user');
    }
  }
};

export default adminService;
