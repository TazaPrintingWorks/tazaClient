import axiosInstance from "../api/axiosInstance";
import ENDPOINTS from "../constants/endpoints";
import { getUser } from "../utils/localStorage/getUser";

const ROLE_MAP = {
  admin: "ADMIN",
  assistant: "ASSISTANT",
  store_keeper: "STOREKEEPER",
};

function getReceiverRole(role) {
  return ROLE_MAP[role] || role?.toUpperCase();
}

function getUserParams() {
  const user = getUser();
  if (!user) return {};
  const params = {};
  if (user.id) params.receiver_user_id = user.id;
  if (user.role) params.receiver_role = getReceiverRole(user.role);
  return params;
}

const notificationService = {
  async getNotifications(params = {}) {
    const response = await axiosInstance.get(ENDPOINTS.NOTIFICATIONS.LIST, {
      params: { ...getUserParams(), ...params },
    });
    return response.data;
  },

  async getUnreadCount() {
    const response = await axiosInstance.get(
      ENDPOINTS.NOTIFICATIONS.UNREAD_COUNT,
      { params: getUserParams() },
    );
    return response.data;
  },

  async markAsRead(id) {
    const response = await axiosInstance.patch(
      ENDPOINTS.NOTIFICATIONS.MARK_AS_READ(id),
    );
    return response.data;
  },

  async markAllAsRead() {
    const response = await axiosInstance.patch(
      ENDPOINTS.NOTIFICATIONS.MARK_ALL_AS_READ,
      {},
      { params: getUserParams() },
    );
    return response.data;
  },

  async getPreferences() {
    const response = await axiosInstance.get(ENDPOINTS.NOTIFICATIONS.PREFERENCES);
    return response.data;
  },

  async saveAudioPreferences(audioSettings) {
    const response = await axiosInstance.put(
      ENDPOINTS.NOTIFICATIONS.AUDIO_PREFERENCES,
      { audio_settings: audioSettings },
    );
    return response.data;
  },
};

export default notificationService;
