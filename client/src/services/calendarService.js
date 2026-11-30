import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const getErrorMessage = (error, fallback) => (
  error.response?.data?.message || error.message || fallback
);

const calendarService = {
  getCalendar: async (from, to) => {
    try {
      const response = await axios.get(`${API_URL}/calendar`, { params: { from, to } });
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load calendar');
    }
  },

  createEvent: async (event) => {
    try {
      const response = await axios.post(`${API_URL}/calendar/events`, event);
      return response.data.event;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to schedule event');
    }
  },

  createAssignment: async (assignment) => {
    try {
      const response = await axios.post(`${API_URL}/calendar/assignments`, assignment);
      return response.data.assignment;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to schedule assignment deadline');
    }
  }
};

export default calendarService;
