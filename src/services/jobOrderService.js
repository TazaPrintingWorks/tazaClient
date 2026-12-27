import axiosInstance from "../api/axiosInstance";
import ENDPOINTS from "../constants/endpoints";

const unwrap = (response) => response.data;

const toList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.list)) return payload.list;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
};

const jobOrderService = {
  async getJobs(params = {}) {
    const response = await axiosInstance.get(ENDPOINTS.JOBS.LIST, { params });
    return toList(unwrap(response));
  },

  async getJobById(id) {
    const response = await axiosInstance.get(ENDPOINTS.JOBS.GET_BY_ID(id));
    return unwrap(response);
  },

  async updateJob(id, payload) {
    const response = await axiosInstance.patch(ENDPOINTS.JOBS.UPDATE(id), payload);
    return unwrap(response);
  },

  async updateJobStatus(id, jobStatus) {
    // Backend status endpoint expects the merged enum value, for example:
    // IN_DESIGN, IN_PRODUCTION, COMPLETED, DELIVERED, CANCELLED.
    // The UI can label DELIVERED as "Deliverable" without changing the API enum.
    const response = await axiosInstance.patch(ENDPOINTS.JOBS.UPDATE_STATUS(id), {
      job_status: jobStatus,
    });
    return unwrap(response);
  },

  async deleteJob(id) {
    const response = await axiosInstance.delete(ENDPOINTS.JOBS.DELETE(id));
    return unwrap(response);
  },
};

export default jobOrderService;


export async function getJobStats() {
  // I read status cards from the dedicated backend aggregate, not the current table page.
  const response = await axiosInstance.get(ENDPOINTS.JOBS.STATS);
  return response.data;
}
