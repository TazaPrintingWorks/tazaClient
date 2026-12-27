import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { fetchBackupHistory } from "./backupService";

export const fetchBackupHistoryAsync = createAsyncThunk(
  "backup/fetchHistory",
  async (query = { skip: 0, limit: 10 }, thunkAPI) => {
    try {
      return await fetchBackupHistory(query);
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data?.detail || error.message || "Something went wrong",
      );
    }
  },
);

const EMPTY_VALUE = {
  total: 0,
  skip: 0,
  limit: 10,
  operations: [],
};

const backupSlice = createSlice({
  name: "backup",
  initialState: {
    data: EMPTY_VALUE,
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBackupHistoryAsync.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchBackupHistoryAsync.fulfilled, (state, action) => {
        state.data = action.payload;
        state.loading = false;
        state.error = null;
      })
      .addCase(fetchBackupHistoryAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      });
  },
});

export default backupSlice.reducer;

export const selectBackupData = (s) => s.backup.data;
export const selectBackupLoading = (s) => s.backup.loading;
export const selectBackupError = (s) => s.backup.error;
