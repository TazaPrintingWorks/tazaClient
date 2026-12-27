import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import reportsService from "../../../services/reportsService";

export const fetchCustomerDistributionAsync = createAsyncThunk(
  "customerReport/fetchCustomerDistribution",
  async ({ level, parent, startDate, endDate } = {}, thunkAPI) => {
    try {
      return await reportsService.getCustomerDistribution({
        level,
        parent,
        startDate,
        endDate,
      });
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

export const fetchCustomerTypeAnalysisAsync = createAsyncThunk(
  "customerReport/fetchCustomerTypeAnalysis",
  async ({ startDate, endDate } = {}, thunkAPI) => {
    try {
      return await reportsService.getCustomerTypeAnalysis({
        startDate,
        endDate,
      });
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

export const fetchTopRevenueCustomersAsync = createAsyncThunk(
  "customerReport/fetchTopRevenueCustomers",
  async ({ startDate, endDate } = {}, thunkAPI) => {
    try {
      return await reportsService.getTopRevenueCustomers({
        startDate,
        endDate,
      });
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

export const fetchFrequentCustomersAsync = createAsyncThunk(
  "customerReport/fetchFrequentCustomers",
  async ({ startDate, endDate } = {}, thunkAPI) => {
    try {
      return await reportsService.getFrequentCustomers({
        startDate,
        endDate,
      });
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

export const fetchDashboardStatsAsync = createAsyncThunk(
  "customerReport/fetchDashboardStats",
  async (_, thunkAPI) => {
    try {
      return await reportsService.getDashboardStats();
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

export const fetchReminderListAsync = createAsyncThunk(
  "customerReport/fetchReminderList",
  async ({ limit } = {}, thunkAPI) => {
    try {
      return await reportsService.getReminderList({ limit });
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Something went wrong",
      );
    }
  },
);

const initialState = {
  distribution: {
    level: "region",
    parent: null,
    startDate: null,
    endDate: null,
    results: [],
    unassignedCount: 0,
    totalCustomers: 0,
    status: "idle",
    error: null,
  },
  typeAnalysis: {
    startDate: null,
    endDate: null,
    results: [],
    status: "idle",
    error: null,
  },
  topRevenue: {
    startDate: null,
    endDate: null,
    results: [],
    status: "idle",
    error: null,
  },
  frequent: {
    startDate: null,
    endDate: null,
    results: [],
    status: "idle",
    error: null,
  },
  dashboardStats: {
    data: {
      total_customers: 0,
      active_customers: 0,
      frequent_customers: 0,
      total_revenue: 0,
      total_customers_change: 0,
      active_customers_change: 0,
      frequent_customers_change: 0,
      total_revenue_change: 0,
    },
    status: "idle",
    error: null,
  },
  reminderList: {
    results: [],
    status: "idle",
    error: null,
  },
};

const customerReportSlice = createSlice({
  name: "customerReport",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomerDistributionAsync.pending, (state, action) => {
        state.distribution.status = "loading";
        state.distribution.error = null;
        const { level, parent, startDate, endDate } = action.meta.arg || {};
        state.distribution.level = level || "region";
        state.distribution.parent = parent || null;
        state.distribution.startDate = startDate || null;
        state.distribution.endDate = endDate || null;
      })
      .addCase(fetchCustomerDistributionAsync.fulfilled, (state, action) => {
        state.distribution.status = "succeeded";
        state.distribution.results = action.payload?.results || [];
        state.distribution.unassignedCount =
          action.payload?.unassigned_customer_count ?? 0;
        state.distribution.totalCustomers =
          action.payload?.total_customers ?? 0;
      })
      .addCase(fetchCustomerDistributionAsync.rejected, (state, action) => {
        state.distribution.status = "failed";
        state.distribution.results = [];
        state.distribution.error = action.payload;
      })
      .addCase(fetchCustomerTypeAnalysisAsync.pending, (state, action) => {
        state.typeAnalysis.status = "loading";
        state.typeAnalysis.error = null;
        const { startDate, endDate } = action.meta.arg || {};
        state.typeAnalysis.startDate = startDate || null;
        state.typeAnalysis.endDate = endDate || null;
      })
      .addCase(fetchCustomerTypeAnalysisAsync.fulfilled, (state, action) => {
        state.typeAnalysis.status = "succeeded";
        state.typeAnalysis.results = action.payload || [];
      })
      .addCase(fetchCustomerTypeAnalysisAsync.rejected, (state, action) => {
        state.typeAnalysis.status = "failed";
        state.typeAnalysis.results = [];
        state.typeAnalysis.error = action.payload;
      })
      .addCase(fetchTopRevenueCustomersAsync.pending, (state, action) => {
        state.topRevenue.status = "loading";
        state.topRevenue.error = null;
        const { startDate, endDate } = action.meta.arg || {};
        state.topRevenue.startDate = startDate || null;
        state.topRevenue.endDate = endDate || null;
      })
      .addCase(fetchTopRevenueCustomersAsync.fulfilled, (state, action) => {
        state.topRevenue.status = "succeeded";
        state.topRevenue.results = action.payload || [];
      })
      .addCase(fetchTopRevenueCustomersAsync.rejected, (state, action) => {
        state.topRevenue.status = "failed";
        state.topRevenue.results = [];
        state.topRevenue.error = action.payload;
      })
      .addCase(fetchFrequentCustomersAsync.pending, (state, action) => {
        state.frequent.status = "loading";
        state.frequent.error = null;
        const { startDate, endDate } = action.meta.arg || {};
        state.frequent.startDate = startDate || null;
        state.frequent.endDate = endDate || null;
      })
      .addCase(fetchFrequentCustomersAsync.fulfilled, (state, action) => {
        state.frequent.status = "succeeded";
        state.frequent.results = action.payload || [];
      })
      .addCase(fetchFrequentCustomersAsync.rejected, (state, action) => {
        state.frequent.status = "failed";
        state.frequent.results = [];
        state.frequent.error = action.payload;
      })
      .addCase(fetchDashboardStatsAsync.pending, (state) => {
        state.dashboardStats.status = "loading";
        state.dashboardStats.error = null;
      })
      .addCase(fetchDashboardStatsAsync.fulfilled, (state, action) => {
        state.dashboardStats.status = "succeeded";
        state.dashboardStats.data = action.payload;
      })
      .addCase(fetchDashboardStatsAsync.rejected, (state, action) => {
        state.dashboardStats.status = "failed";
        state.dashboardStats.error = action.payload;
      })
      .addCase(fetchReminderListAsync.pending, (state) => {
        state.reminderList.status = "loading";
        state.reminderList.error = null;
      })
      .addCase(fetchReminderListAsync.fulfilled, (state, action) => {
        state.reminderList.status = "succeeded";
        state.reminderList.results = action.payload || [];
      })
      .addCase(fetchReminderListAsync.rejected, (state, action) => {
        state.reminderList.status = "failed";
        state.reminderList.results = [];
        state.reminderList.error = action.payload;
      });
  },
});

export default customerReportSlice.reducer;

export const selectDistributionResults = (state) =>
  state.customerReport?.distribution?.results ?? [];
export const selectDistributionStatus = (state) =>
  state.customerReport.distribution.status;
export const selectDistributionError = (state) =>
  state.customerReport.distribution.error;
export const selectDistributionUnassignedCount = (state) =>
  state.customerReport.distribution.unassignedCount;
export const selectDistributionTotalCustomers = (state) =>
  state.customerReport.distribution.totalCustomers;

export const selectCustomerTypeResults = (state) =>
  state.customerReport?.typeAnalysis?.results ?? [];
export const selectCustomerTypeStatus = (state) =>
  state.customerReport.typeAnalysis.status;
export const selectCustomerTypeError = (state) =>
  state.customerReport.typeAnalysis.error;

export const selectTopRevenueResults = (state) =>
  state.customerReport?.topRevenue?.results ?? [];
export const selectTopRevenueStatus = (state) =>
  state.customerReport.topRevenue.status;
export const selectTopRevenueError = (state) =>
  state.customerReport.topRevenue.error;

export const selectFrequentResults = (state) =>
  state.customerReport?.frequent?.results ?? [];
export const selectFrequentStatus = (state) =>
  state.customerReport.frequent.status;
export const selectFrequentError = (state) =>
  state.customerReport.frequent.error;

export const selectDashboardStatsData = (state) =>
  state.customerReport?.dashboardStats?.data;
export const selectDashboardStatsStatus = (state) =>
  state.customerReport.dashboardStats.status;
export const selectDashboardStatsError = (state) =>
  state.customerReport.dashboardStats.error;

export const selectReminderListResults = (state) =>
  state.customerReport?.reminderList?.results ?? [];
export const selectReminderListStatus = (state) =>
  state.customerReport.reminderList.status;
export const selectReminderListError = (state) =>
  state.customerReport.reminderList.error;
