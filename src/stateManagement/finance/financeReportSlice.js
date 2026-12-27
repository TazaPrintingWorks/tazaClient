import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import fetchFinanceReport from "./financeReportService";

// ── Async thunks ──────────────────────────────────────────────────────────────
export const fetchFinanceReportAsync = createAsyncThunk(
  "financeReport/fetchFinanceReport",
  async (query = "", thunkAPI) => {
    try {
      return await fetchFinanceReport(query);
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);


// ── Slice ─────────────────────────────────────────────────────────────────────
const financeReportSlice = createSlice({
  name: "financeReport",
  initialState: {
    // Keep data null until the first request completes so Finance Overview can
    // show a real loading state instead of rendering "No data" placeholders.
    data: null,
    loading: false,
    error: null,
  },
  reducers: {
    setFinanceReportFilter: (state, action) => {
      state.filter = action.payload;
    },
  },

  // ── Async reducers ────────────────────────────────────────────────────────
  extraReducers: (builder) => {
    builder
      .addCase(fetchFinanceReportAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchFinanceReportAsync.fulfilled, (state, action) => {
        state.loading = false;
        state.data = action.payload;
      })
      .addCase(fetchFinanceReportAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export default financeReportSlice.reducer;

export const { setFinanceReportFilter } = financeReportSlice.actions;

// ── Selectors ─────────────────────────────────────────────────────────────────
export const selectFinanceReportData = (s) => s.financeReport.data;
export const selectFinanceReportLoading = (s) => s.financeReport.loading;
export const selectFinanceReportError = (s) => s.financeReport.error;
