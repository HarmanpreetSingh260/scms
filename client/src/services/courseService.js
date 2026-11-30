import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const courseService = {
  getCourses: async (filters = {}) => {
    try {
      const params = new URLSearchParams();

      if (filters.search) params.append('search', filters.search);
      if (filters.semester) params.append('semester', filters.semester);
      if (filters.teacher_id) params.append('teacher_id', filters.teacher_id);
      if (filters.sort) params.append('sort', filters.sort);
      if (filters.limit) params.append('limit', filters.limit);
      if (filters.page) params.append('page', filters.page);

      const response = await axios.get(
        `${API_URL}/courses?${params.toString()}`
      );

      return response.data;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to fetch courses';
    }
  },

  getCourseById: async (courseId) => {
    try {
      const response = await axios.get(`${API_URL}/courses/${courseId}`);
      return response.data.course;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to fetch course';
    }
  },

  createCourse: async (courseData) => {
    try {
      const response = await axios.post(`${API_URL}/courses`, courseData);
      return response.data.course;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to create course';
    }
  },

  updateCourse: async (courseId, courseData) => {
    try {
      const response = await axios.put(
        `${API_URL}/courses/${courseId}`,
        courseData
      );
      return response.data.course;
    } catch (error) {
      throw error.response?.data?.message || 'Failed to update course';
    }
  },

  deleteCourse: async (courseId) => {
    try {
      await axios.delete(`${API_URL}/courses/${courseId}`);
      return { success: true };
    } catch (error) {
      throw error.response?.data?.message || 'Failed to delete course';
    }
  }
};

export default courseService;
