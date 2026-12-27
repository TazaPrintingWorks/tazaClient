import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import fetchJobs from "./JobsService";

// ── Async thunks ──────────────────────────────────────────────────────────────
export const fetchJobsAsync = createAsyncThunk(
  "jobs/fetchJobs",
  async (query, thunkAPI) => {
    try {
      return await fetchJobs(query);
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

const EMPTY_VALUE = {
  total: 0,
  skip: 0,
  limit: 10,
  data: [],
};

// ── Slice ─────────────────────────────────────────────────────────────────────
const jobsSlice = createSlice({
  name: "jobs",
  initialState: {
    data: EMPTY_VALUE,
    loading: false,
    error: null,
  },
  reducers: {
    deleteJob: (state, action) => {
      const jobs = state.data?.data;
      if (!jobs) return;

      const initialLength = jobs.length;
      state.data.data = jobs.filter((job) => job.id !== action.payload);

      // Only decrement total if an item was actually removed
      if (state.data.data.length < initialLength) {
        state.data.total = Math.max(0, state.data.total - 1);
      }
    },
    addNewJobItem: (state, action) => {
      // Prepend to top of the list so new items appear first
      if (Array.isArray(state.data?.data)) {
        state.data.data.unshift(action.payload);
        state.data.total = (state.data.total || 0) + 1;
      }
    },

    updateJobItem: (state, action) => {
      if (Array.isArray(state.data?.data)) {
        const index = state.data.data.findIndex(
          (job) => job.id === action.payload.id,
        );
        if (index !== -1) {
          // Merge existing job with updated payload fields
          state.data.data[index] = {
            ...state.data.data[index],
            ...action.payload,
          };
        }
      }
    },
  },
  // ── Async reducers ────────────────────────────────────────────────────────
  extraReducers: (builder) => {
    builder
      .addCase(fetchJobsAsync.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchJobsAsync.fulfilled, (state, action) => {
        state.data = action.payload;
        state.loading = false;
        state.error = null;
      })
      .addCase(fetchJobsAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      });
  },
});

export default jobsSlice.reducer;

// ── Selectors ─────────────────────────────────────────────────────────────────
export const selectJobsData = (s) => s.jobs.data;
export const selectJobsLoading = (s) => s.jobs.loading;
export const selectJobsError = (s) => s.jobs.error;

export const { deleteJob, updateJobItem, addNewJobItem } = jobsSlice.actions;
