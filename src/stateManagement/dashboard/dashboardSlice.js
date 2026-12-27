import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import fetchDashboardReport from "./dashbaordService";

// ── Async thunks ──────────────────────────────────────────────────────────────
export const fetchDashboardReportAsync = createAsyncThunk(
  "dashboardReport/fetchDashboardReport",
  async (query = "", thunkAPI) => {
    try {
      return await fetchDashboardReport(query);
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

// ── Slice ─────────────────────────────────────────────────────────────────────
const dashboardReportSlice = createSlice({
  name: "dashboardReport",
  initialState: {
    data: null,
    loading: false,
    error: null,
  },

  // ── Async reducers ────────────────────────────────────────────────────────
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboardReportAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDashboardReportAsync.fulfilled, (state, action) => {
        state.loading = false;
        state.data = action.payload;
      })
      .addCase(fetchDashboardReportAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export default dashboardReportSlice.reducer;

// ── Selectors ─────────────────────────────────────────────────────────────────
export const selectDashboardReportData = (s) => s.dashboardReport.data;
export const selectDashboardReportLoading = (s) => s.dashboardReport.loading;
export const selectDashboardReportError = (s) => s.dashboardReport.error;
