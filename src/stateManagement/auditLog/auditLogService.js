import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { buildQuery } from "@/utils/queryBuilder";

/**
 * @param {Object} params
 * @param {string} [params.action]
 * @param {string} [params.entity_type]
 * @param {string} [params.employee_email]
 * @param {number} [params.skip]
 * @param {number} [params.limit]
 */
async function fetchAuditLogs(params = {}) {
  const query = buildQuery(params);

  const response = await axiosInstance.get(
    `${ENDPOINTS.AUDIT_LOG.GET_AUDITS}?${query}`,
  );

  if (!response.data) {
    let message = `Failed to load audit logs (${response.status})`;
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
export default fetchAuditLogs;

export const fetchActionAndEntity = async () => {
  const [actionResponse, entityResponse] = await Promise.all([
    axiosInstance.get(ENDPOINTS.AUDIT_LOG.GET_AUDIT_ACTION),
    axiosInstance.get(ENDPOINTS.AUDIT_LOG.GET_AUDIT_ENTITY),
  ]);

  return {
    actions: actionResponse.data || [],
    entities: entityResponse.data || [],
  };
};
