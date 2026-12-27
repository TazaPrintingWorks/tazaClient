import axiosInstance from "../../../api/axiosInstance";
import ENDPOINTS from "../../../constants/endpoints";

const fetchPermissions = async () => {
  const response = await axiosInstance.get(ENDPOINTS.PERMISSIONS.BASE);
  if (!Array.isArray(response.data)) {
    throw new Error("Unexpected response format from permissions list");
  }
  return response.data;
};

const saveRoleChanges = async (updates) => {
  const response = await axiosInstance.patch(ENDPOINTS.PERMISSIONS.BULK_UPDATE_ROLES, {
    updates,
  });
  return response.data;
};

const permissionService = {
  fetchPermissions,
  saveRoleChanges,
};

export default permissionService;
