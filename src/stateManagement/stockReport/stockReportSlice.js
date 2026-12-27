// stockReportSlice.js

import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchStockCategory } from "./stockReportService";

/*
|--------------------------------------------------------------------------
| Thunk
|--------------------------------------------------------------------------
*/

export const fetchStockCategoriesAsync = createAsyncThunk(
  "stock/fetchStockCategories",
  async (_, thunkAPI) => {
    try {
      return await fetchStockCategory();
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

/*
|--------------------------------------------------------------------------
| Slice
|--------------------------------------------------------------------------
*/

const initialState = {
  categories: [],
  currentData: [],
  loading: false,
  error: null,
  categoryError: null,
};

const stockReportSlice = createSlice({
  name: "stock/report",
  initialState,
  reducers: {},

  extraReducers: (builder) => {
    builder
      .addAsyncThunk(fetchStockCategoriesAsync, (state) => {
        state.categoryError = null;
      })
      .addCase(fetchStockCategoriesAsync.fulfilled, (state, action) => {
        state.categories = action.payload;
      })
      .addCase(fetchStockCategoriesAsync.rejected, (state, action) => {
        state.categories = [];
        state.categoryError = action.payload;
      });
  },
});

export default stockReportSlice.reducer;

// selectors
export const selectStockReportLoading = (state) => state.stockReport.loading;
export const selectStockCategories = (state) => state.stockReport.categories;
export const selectStockCategoryError = (state) =>
  state.stockReport.categoryError;
