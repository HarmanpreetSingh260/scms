import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const getErrorMessage = (error, fallback) => (
  error.response?.data?.message || error.message || fallback
);

const attendanceService = {
  getSessions: async () => {
    try {
      const response = await axios.get(`${API_URL}/attendance/sessions`);
      return response.data.sessions;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load attendance sessions');
    }
  },

  createSession: async (data) => {
    try {
      const response = await axios.post(`${API_URL}/attendance/sessions`, data);
      return response.data.session;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to open attendance');
    }
  },

  checkIn: async (sessionId, attendancePassword) => {
    try {
      const response = await axios.post(`${API_URL}/attendance/sessions/${sessionId}/check-in`, {
        attendancePassword
      });
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to submit attendance');
    }
  },

  getRecords: async (sessionId) => {
    try {
      const response = await axios.get(`${API_URL}/attendance/sessions/${sessionId}/records`);
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load the class roster');
    }
  },

  closeSession: async (sessionId) => {
    try {
      const response = await axios.post(`${API_URL}/attendance/sessions/${sessionId}/close`);
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to close attendance');
    }
  }
};

export default attendanceService;
