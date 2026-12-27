import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { buildQuery } from "@/utils/queryBuilder";

/**
 * @param {Object} params
 * @param {number} [params.skip]
 * @param {number} [params.limit]
 */
async function fetchJobs(params = {}) {
  const query = buildQuery(params);

  const response = await axiosInstance.get(
    `${ENDPOINTS.JOBS.GET_JOBS}?${query}`,
  );

  if (!response.data) {
    let message = `Failed to load jobs (${response.status})`;
    try {
      const body = await response.data;
      message = body?.message || body?.detail || message;
    } catch {
      // fail
    }
    throw new Error(message);
  }

  return response.data;
}
export default fetchJobs;
