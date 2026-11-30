import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getErrorMessage = (error, fallback) => (
  error.response?.data?.message || error.message || fallback
);

const feeService = {
  getStudentFees: async () => {
    try {
      const response = await axios.get(`${API_URL}/fees`);
      return response.data.fees;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load fee information');
    }
  },

  submitPayment: async (semester, paymentReference) => {
    try {
      const response = await axios.post(`${API_URL}/fees/${semester}/payments`, {
        paymentReference
      });
      return response.data.payment;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to submit payment reference');
    }
  },

  getAdminOverview: async () => {
    try {
      const response = await axios.get(`${API_URL}/fees/admin/overview`);
      return response.data;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to load fee management');
    }
  },

  updateSemesterFee: async (semester, amount, dueAt) => {
    try {
      const response = await axios.put(`${API_URL}/fees/admin/semesters/${semester}`, { amount, dueAt });
      return response.data.fee;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to update semester fee');
    }
  },

  reviewPayment: async (paymentId, status) => {
    try {
      const response = await axios.put(`${API_URL}/fees/admin/payments/${paymentId}/review`, { status });
      return response.data.payment;
    } catch (error) {
      throw getErrorMessage(error, 'Failed to review payment');
    }
  }
};

export default feeService;
