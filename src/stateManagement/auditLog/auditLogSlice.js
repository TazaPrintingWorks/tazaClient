import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import fetchAuditLogs, { fetchActionAndEntity } from "./auditLogService";

// ── Async thunks ──────────────────────────────────────────────────────────────
export const fetchAuditLogAsync = createAsyncThunk(
  "auditLog/fetchAuditLog",
  async (
    query = {
      skip: 0,
      limit: 10,
    },
    thunkAPI,
  ) => {
    try {
      return await fetchAuditLogs(query);
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

export const fetchEntityAndActionAsync = createAsyncThunk(
  "auditLog/fetchEntitiesAndActions",
  async () => {
    return await fetchActionAndEntity();
  },
);

const EMPTY_VALUE = {
  total: 0,
  skip: 0,
  limit: 10,
  logs: [],
};

// ── Slice ─────────────────────────────────────────────────────────────────────
const auditLogSlice = createSlice({
  name: "auditLog",
  initialState: {
    data: EMPTY_VALUE,
    loading: false,
    error: null,
    actions: [],
    entities: [],
  },

  // ── Async reducers ────────────────────────────────────────────────────────
  extraReducers: (builder) => {
    builder
      .addCase(fetchAuditLogAsync.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAuditLogAsync.fulfilled, (state, action) => {
        state.data = action.payload;
        state.loading = false;
        state.error = null;
      })
      .addCase(fetchAuditLogAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      })
      .addCase(fetchEntityAndActionAsync.fulfilled, (state, action) => {
        state.actions = action.payload.actions;
        state.entities = action.payload.entities;
      });
  },
});

export default auditLogSlice.reducer;

// ── Selectors ─────────────────────────────────────────────────────────────────
export const selectAuditLogData = (s) => s.auditLog.data;
export const selectAuditLogLoading = (s) => s.auditLog.loading;
export const selectAuditLogError = (s) => s.auditLog.error;
export const selectActions = (s) => s.auditLog.actions;
export const selectEntities = (s) => s.auditLog.entities;
