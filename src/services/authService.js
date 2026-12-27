import axiosInstance from "../api/axiosInstance";
import ENDPOINTS from "../constants/endpoints";

const unwrap = (response) => response.data;

const authService = {
  async forgotPassword(email) {
    const response = await axiosInstance.post(ENDPOINTS.AUTH.FORGOT_PASSWORD, {
      email,
    });
    return unwrap(response);
  },

  async verifyOtp(email, otp) {
    const response = await axiosInstance.post(ENDPOINTS.AUTH.VERIFY_OTP, {
      email,
      otp,
    });
    return unwrap(response);
  },

  async resetPassword(email, newPassword) {
    const response = await axiosInstance.post(ENDPOINTS.AUTH.RESET_PASSWORD, {
      email,
      new_password: newPassword,
    });
    return unwrap(response);
  },
};

export default authService;
