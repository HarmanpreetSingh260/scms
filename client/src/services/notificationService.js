import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const getErrorMessage = (error, fallback) => (
  error.response?.data?.message || error.message || fallback
);

const notificationService = {
  getNotifications: async () => {
    try {
      const response = await axios.get(`${API_URL}/notifications`);
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load notifications');
    }
  },

  markRead: async (notificationId) => {
    try {
      const response = await axios.patch(`${API_URL}/notifications/${notificationId}/read`);
      return response.data.notification;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to mark notification as read');
    }
  },

  markAllRead: async () => {
    try {
      await axios.post(`${API_URL}/notifications/read-all`);
    } catch (error) {
      throw getErrorMessage(error, 'Failed to mark notifications as read');
    }
  }
};

export default notificationService;
