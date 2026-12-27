import axiosInstance from "../api/axiosInstance";
import ENDPOINTS from "../constants/endpoints";

const unwrap = (r) => r.data;

const attendanceService = {
  async getSummary(params = {}) {
    return unwrap(await axiosInstance.get(ENDPOINTS.ATTENDANCE.SUMMARY, { params }));
  },
  async getLogs(params = {}) {
    return unwrap(await axiosInstance.get(ENDPOINTS.ATTENDANCE.LOGS, { params }));
  },
  async saveManual(payload) {
    return unwrap(await axiosInstance.post(ENDPOINTS.ATTENDANCE.MANUAL, payload));
  },
  async updateLog(id, payload) {
    return unwrap(await axiosInstance.patch(ENDPOINTS.ATTENDANCE.UPDATE_LOG(id), payload));
  },
  async deleteLog(id) {
    return unwrap(await axiosInstance.delete(ENDPOINTS.ATTENDANCE.DELETE_LOG(id)));
  },
  async importFile(file) {
    const formData = new FormData();
    formData.append("file", file);
    return unwrap(
      await axiosInstance.post(ENDPOINTS.ATTENDANCE.IMPORT, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    );
  },
  async testDevicePush(payload) {
    return unwrap(await axiosInstance.post(ENDPOINTS.ATTENDANCE.DEVICE_PUSH, payload));
  },
  async simulatePunch(payload) {
    return unwrap(await axiosInstance.post(ENDPOINTS.ATTENDANCE.SIMULATE_PUNCH, payload));
  },
  async getDevices() {
    return unwrap(await axiosInstance.get(ENDPOINTS.ATTENDANCE.DEVICES));
  },
  async createDevice(payload) {
    return unwrap(await axiosInstance.post(ENDPOINTS.ATTENDANCE.DEVICES, payload));
  },
  async updateDevice(id, payload) {
    return unwrap(await axiosInstance.patch(ENDPOINTS.ATTENDANCE.DEVICE_BY_ID(id), payload));
  },
  async deleteDevice(id) {
    return unwrap(await axiosInstance.delete(ENDPOINTS.ATTENDANCE.DEVICE_BY_ID(id)));
  },
  async getShiftRules() {
    return unwrap(await axiosInstance.get(ENDPOINTS.ATTENDANCE.SHIFT_RULES));
  },
  async updateShiftRules(payload) {
    return unwrap(await axiosInstance.put(ENDPOINTS.ATTENDANCE.SHIFT_RULES, payload));
  },
  async getBiometricMappings() {
    return unwrap(await axiosInstance.get(ENDPOINTS.ATTENDANCE.BIOMETRIC_MAPPINGS));
  },
  async saveBiometricMapping(payload) {
    return unwrap(await axiosInstance.post(ENDPOINTS.ATTENDANCE.BIOMETRIC_MAPPINGS, payload));
  },
  async deleteBiometricMapping(id) {
    return unwrap(await axiosInstance.delete(ENDPOINTS.ATTENDANCE.DELETE_MAPPING(id)));
  },
  async getAnalytics(params = {}) {
    return unwrap(await axiosInstance.get(ENDPOINTS.ATTENDANCE.ANALYTICS, { params }));
  },
  async downloadExport({ format = "csv", ...params } = {}) {
    const response = await axiosInstance.get(ENDPOINTS.ATTENDANCE.EXPORT, {
      params: { ...params, format },
      responseType: "blob",
    });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `attendance-${params.start_date || "report"}-to-${params.end_date || "today"}.${format}`;
    link.click();
    URL.revokeObjectURL(url);
  },
};

export default attendanceService;
