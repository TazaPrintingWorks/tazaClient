import axiosInstance from "../../../api/axiosInstance";
import ENDPOINTS from "../../../constants/endpoints";

const fetchUsers = async () => {
  const response = await axiosInstance.get(ENDPOINTS.USERS.BASE);
  return response.data;
};

const deleteUser = async (id) => {
  const response = await axiosInstance.delete(ENDPOINTS.USERS.DELETE(id));
  return response.data;
};

const usersService = {
  fetchUsers,
  deleteUser,
};

export default usersService;
