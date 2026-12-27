import {
  createAsyncThunk,
  createSelector,
  createSlice,
} from "@reduxjs/toolkit";

import notificationService from "../../../services/notificationService";

const normalizeNotification = (n) => ({
  id: n.id,
  type: n.type,
  severity: n.severity,
  title: n.title,
  message: n.message,
  module: n.module,
  record_id: n.record_id,
  targetType: n.target_type || n.targetType,
  targetId: n.target_id || n.targetId,
  senderName: n.sender_name || n.senderName,
  receiverRole: n.receiver_role || n.receiverRole,
  receiverUserId: n.receiver_user_id || n.receiverUserId,
  isRead: n.is_read ?? n.isRead,
  createdAt: n.created_at || n.createdAt,
  readAt: n.read_at || n.readAt,
  reason: n.reason,
});

export const fetchNotificationsAsync = createAsyncThunk(
  "notifications/fetchNotifications",
  async (params, thunkAPI) => {
    try {
      const data = await notificationService.getNotifications(params);
      const items = Array.isArray(data) ? data : data.results || data;
      return items.map(normalizeNotification);
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

export const markAsRead = createAsyncThunk(
  "notifications/markAsRead",
  async (id, thunkAPI) => {
    try {
      await notificationService.markAsRead(id);
      return id;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

export const markAllAsRead = createAsyncThunk(
  "notifications/markAllAsRead",
  async (_, thunkAPI) => {
    try {
      await notificationService.markAllAsRead();
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

export const fetchUnreadCountAsync = createAsyncThunk(
  "notifications/fetchUnreadCount",
  async (_, thunkAPI) => {
    try {
      const data = await notificationService.getUnreadCount();
      return data.count ?? data;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

const initialState = {
  notifications: [],
  unreadCount: 0,
  loading: false,
  error: null,
};

const notificationSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    addIncomingNotification: (state, action) => {
      const normalized = normalizeNotification(action.payload);
      if (!normalized.id) return;
      const exists = state.notifications.some((n) => n.id === normalized.id);
      if (exists) return;
      state.notifications.unshift(normalized);
      state.notifications = state.notifications.slice(0, 200);
      if (!normalized.isRead) state.unreadCount += 1;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotificationsAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotificationsAsync.fulfilled, (state, action) => {
        state.loading = false;
        state.notifications = action.payload;
      })
      .addCase(fetchNotificationsAsync.rejected, (state, action) => {
        state.loading = false;
        state.notifications = [];
        state.error = action.payload;
      })

      .addCase(markAsRead.fulfilled, (state, action) => {
        const notification = state.notifications.find(
          (n) => n.id === action.payload,
        );
        if (notification) {
          if (!notification.isRead) state.unreadCount = Math.max(0, state.unreadCount - 1);
          notification.isRead = true;
        }
      })

      .addCase(markAllAsRead.fulfilled, (state) => {
        state.notifications.forEach((n) => {
          n.isRead = true;
        });
        state.unreadCount = 0;
      })

      .addCase(fetchUnreadCountAsync.fulfilled, (state, action) => {
        state.unreadCount = action.payload;
      });
  },
});

export const { addIncomingNotification } = notificationSlice.actions;

export default notificationSlice.reducer;

const EMPTY_NOTIFICATIONS = [];

export const selectNotifications = (state) =>
  state.notifications?.notifications ?? EMPTY_NOTIFICATIONS;
export const selectNotificationsLoading = (state) =>
  state.notifications?.loading ?? false;
export const selectUnreadCount = (state) =>
  state.notifications?.unreadCount ?? 0;
export const selectPendingStockAlerts = createSelector(
  [selectNotifications],
  (notifications) =>
    notifications.filter(
      (n) => !n.isRead && ["LOW_STOCK", "OUT_OF_STOCK"].includes(n.type) && n.module === "STOCK",
    ),
);
export const selectNotificationById = (id) =>
  createSelector([selectNotifications], (notifications) =>
    notifications.find((n) => n.id === id),
  );
