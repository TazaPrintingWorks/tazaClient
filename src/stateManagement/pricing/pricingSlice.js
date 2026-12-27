import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import fetchPricing from "./pricingService";
import axiosInstance from "../../api/axiosInstance";

let inFlightJobPriceList = null;

export const fetchPricingAsync = createAsyncThunk(
  "pricingAndPayments/fetchPricing",
  async (query, thunkAPI) => {
    try {
      return await fetchPricing(query);
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

export const fetchJobPriceListAsync = createAsyncThunk(
  "pricingAndPayments/fetchJobPriceList",
  async (options = {}, thunkAPI) => {
    const force = Boolean(options?.force);
    const state = thunkAPI.getState()?.pricing;
    if (!force && state?.jobOptionsLoaded && state?.jobOptions?.length > 0) {
      return state.jobOptions;
    }
    try {
      if (!inFlightJobPriceList) {
        inFlightJobPriceList = axiosInstance
          .get("/jobs/job-options/price-list")
          .then((r) => (Array.isArray(r.data) ? r.data : []))
          .finally(() => {
            inFlightJobPriceList = null;
          });
      }
      return await inFlightJobPriceList;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error?.userMessage || error?.response?.data?.detail || error.message || "Failed to load price list",
      );
    }
  },
);

const EMPTY_VALUE = [];

const pricingSlice = createSlice({
  name: "pricing",
  initialState: {
    data: EMPTY_VALUE,
    loading: false,
    error: null,
    jobOptions: EMPTY_VALUE,
    jobOptionsLoading: false,
    jobOptionsLoaded: false,
    jobOptionsError: null,
  },
  reducers: {
    invalidateJobPriceList: (state) => {
      state.jobOptionsLoaded = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPricingAsync.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchPricingAsync.fulfilled, (state, action) => {
        state.data = action.payload;
        state.loading = false;
        state.error = null;
      })
      .addCase(fetchPricingAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      })
      .addCase(fetchJobPriceListAsync.pending, (state) => {
        state.jobOptionsLoading = true;
        state.jobOptionsError = null;
      })
      .addCase(fetchJobPriceListAsync.fulfilled, (state, action) => {
        state.jobOptions = action.payload;
        state.jobOptionsLoading = false;
        state.jobOptionsLoaded = true;
        state.jobOptionsError = null;
      })
      .addCase(fetchJobPriceListAsync.rejected, (state, action) => {
        state.jobOptionsLoading = false;
        state.jobOptionsError = action.payload || "Failed to load price list";
      });
  },
});

export const { invalidateJobPriceList } = pricingSlice.actions;

export default pricingSlice.reducer;

export const selectPricingData = (s) => s.pricing?.data || EMPTY_VALUE;
export const selectPricingLoading = (s) => s.pricing?.loading ?? false;
export const selectPricingError = (s) => s.pricing?.error ?? null;
export const selectJobPriceList = (s) => s.pricing?.jobOptions || EMPTY_VALUE;
export const selectJobPriceListLoading = (s) => s.pricing?.jobOptionsLoading ?? false;
export const selectJobPriceListLoaded = (s) => s.pricing?.jobOptionsLoaded ?? false;
export const selectJobPriceListError = (s) => s.pricing?.jobOptionsError ?? null;
