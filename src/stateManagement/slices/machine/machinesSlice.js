import {
  createSlice,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import machinesService from "./machineService";

// ── Async thunks ──────────────────────────────────────────────────────────────
export const fetchMachinesAsync = createAsyncThunk(
  "machines/fetchMachines",
  async (params = {}, thunkAPI) => {
    try {
      return await machinesService.fetchMachines(params);
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

export const fetchMachinePerformanceAsync = createAsyncThunk(
  "machines/fetchPerformance",
  async (params = {}, thunkAPI) => {
    try {
      return await machinesService.fetchPerformanceAnalytics(params);
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

export const fetchMachineStatusAnalyticsAsync = createAsyncThunk(
  "machines/fetchStatusAnalytics",
  async (_, thunkAPI) => {
    try {
      return await machinesService.fetchStatusAnalytics();
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

// ── Slice ─────────────────────────────────────────────────────────────────────
const machinesSlice = createSlice({
  name: "machines",
  initialState: {
    data: {
      list: [],
      total: 0,
      statusCounts: {
        entire: 0,
        total: 0,
        active: 0,
        inactive: 0,
        maintenance: 0,
        retired: 0,
      },
      search: "",
      status: "",
      page: 1,
      itemPerPage: 10,
      lastFetchedKey: null,
    },
    performance: {
      data: null,
      loading: false,
      error: null,
      hasFetched: false,
    },
    isFormOpen: false,
    editMachine: null,
    deleteTarget: null,
    viewMachine: null,
    loading: false,
    error: null,

    statusAnalytics: null,
    analyticsLoading: false,
    analyticsError: null,
    analyticsFetched: false,
  },
  reducers: {
    addNewMachine: (state, action) => {
      const machine = action.payload;
      const status = machine.status?.toLowerCase();

      state.data.list.push(machine);
      state.data.total++;
      state.data.statusCounts.total++;
      state.data.statusCounts.entire++;

      if (status in state.data.statusCounts) {
        state.data.statusCounts[status]++;
      }
    },

    updateMachine: (state, action) => {
      const updated = action.payload;
      const idx = state.data.list.findIndex((m) => m.id === updated.id);
      if (idx === -1) return;

      const oldStatus = state.data.list[idx].status?.toLowerCase();
      const newStatus = updated.status?.toLowerCase();

      state.data.list[idx] = updated;

      if (oldStatus !== newStatus) {
        if (oldStatus in state.data.statusCounts) {
          state.data.statusCounts[oldStatus]--;
        }
        if (newStatus in state.data.statusCounts) {
          state.data.statusCounts[newStatus]++;
        }
      }
    },

    deleteMachine: (state, action) => {
      const { id } = action.payload;
      const machine = state.data.list.find((m) => m.id === id);
      if (!machine) return;

      const status = machine.status?.toLowerCase();
      state.data.list = state.data.list.filter((m) => m.id !== id);
      state.data.total--;
      state.data.statusCounts.total--;
      state.data.statusCounts.entire--;
      if (status in state.data.statusCounts) {
        state.data.statusCounts[status]--;
      }
    },

    setSearch(state, action) {
      state.data.search = action.payload;
      state.data.page = 1;
    },
    setStatusFilter(state, action) {
      state.data.status = action.payload;
      state.data.page = 1;
    },
    setPage(state, action) {
      state.data.page = action.payload;
    },
    setItemPerPage(state, action) {
      state.data.itemPerPage = action.payload;
      state.data.page = 1;
    },

    openAddForm(state) {
      state.isFormOpen = true;
      state.editMachine = null;
    },
    openEditForm(state, action) {
      state.isFormOpen = true;
      state.editMachine = action.payload;
    },
    closeForm(state) {
      state.isFormOpen = false;
      state.editMachine = null;
    },

    setDeleteTarget(state, action) {
      state.deleteTarget = action.payload;
    },
    clearDeleteTarget(state) {
      state.deleteTarget = null;
    },
    setViewMachine(state, action) {
      state.viewMachine = action.payload;
    },
    clearViewMachine(state) {
      state.viewMachine = null;
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchMachinesAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      // .addCase(fetchMachinesAsync.fulfilled, (state, action) => {
      //   state.loading = false;
      //   const { page, itemPerPage, search, status } = action.meta.arg;
      //   const key = `${page}|${itemPerPage}|${search}|${status}`;
      //   state.data = { ...action.payload, lastFetchedKey: key };
      // })
      .addCase(fetchMachinesAsync.fulfilled, (state, action) => {
        state.loading = false;
        // action.meta.arg can be undefined if the thunk was dispatched with no
        // params at all — guard with {} so this never crashes, and fall back to
        // whatever's already in state for any field the caller didn't pass.
        const arg = action.meta.arg || {};
        const page = arg.page ?? state.data.page;
        const itemPerPage = arg.itemPerPage ?? state.data.itemPerPage;
        const search = arg.search ?? state.data.search;
        const status = arg.status ?? state.data.status;
        const key = `${page}|${itemPerPage}|${search}|${status}`;
        state.data = { ...action.payload, lastFetchedKey: key };
      })
      .addCase(fetchMachinesAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      .addCase(fetchMachinePerformanceAsync.pending, (state) => {
        state.performance.loading = true;
        state.performance.error = null;
      })
      .addCase(fetchMachinePerformanceAsync.fulfilled, (state, action) => {
        state.performance.loading = false;
        state.performance.data = action.payload;
        state.performance.hasFetched = true;
      })
      .addCase(fetchMachinePerformanceAsync.rejected, (state, action) => {
        state.performance.loading = false;
        state.performance.error = action.payload;
      })

      .addCase(fetchMachineStatusAnalyticsAsync.pending, (state) => {
        state.analyticsLoading = true;
        state.analyticsError = null;
      })
      .addCase(fetchMachineStatusAnalyticsAsync.fulfilled, (state, action) => {
        state.analyticsLoading = false;
        state.statusAnalytics = action.payload;
        state.analyticsFetched = true;
      })
      .addCase(fetchMachineStatusAnalyticsAsync.rejected, (state, action) => {
        state.analyticsLoading = false;
        state.analyticsError = action.payload;
      });
  },
});

export const {
  addNewMachine,
  updateMachine,
  deleteMachine,
  setSearch,
  setStatusFilter,
  setPage,
  setItemPerPage,
  openAddForm,
  openEditForm,
  closeForm,
  setDeleteTarget,
  clearDeleteTarget,
  setViewMachine,
  clearViewMachine,
} = machinesSlice.actions;

export default machinesSlice.reducer;

// ── Selectors ─────────────────────────────────────────────────────────────────
export const selectMachinesData = (s) => s.machines.data.list;
export const selectMachinesLoading = (s) => s.machines.loading;
export const selectMachinesError = (s) => s.machines.error;
export const selectIsFormOpen = (s) => s.machines.isFormOpen;
export const selectEditMachine = (s) => s.machines.editMachine;
export const selectDeleteTarget = (s) => s.machines.deleteTarget;
export const selectViewMachine = (s) => s.machines.viewMachine;

export const selectMachinePerformance = (s) => s.machines.performance.data;
export const selectMachinePerformanceLoading = (s) =>
  s.machines.performance.loading;
export const selectMachinePerformanceError = (s) =>
  s.machines.performance.error;
export const selectMachinePerformanceFetched = (s) =>
  s.machines.performance.hasFetched;

const DEFAULT_STATS = {
  entire: 0,
  total: 0,
  active: 0,
  inactive: 0,
  maintenance: 0,
  retired: 0,
};

export const selectStats = (s) =>
  s?.machines?.data?.statusCounts || DEFAULT_STATS;

export const selectMetaData = createSelector(
  (s) => s?.machines?.data,
  (metaData) => ({
    total: metaData?.total ?? 0,
    search: metaData?.search ?? "",
    page: metaData?.page ?? 1,
    itemPerPage: metaData?.itemPerPage ?? 10,
    status: metaData?.status ?? "",
  }),
);

export const selectMachinesFetchKey = (s) =>
  s?.machines?.data?.lastFetchedKey ?? null;

const DEFAULT_STATUS_ANALYTICS = {
  total: 0,
  active: 0,
  inactive: 0,
  maintenance: 0,
  retired: 0,
  soft_deleted: 0,
  due_for_service: 0,
  status_breakdown: [],
};

export const selectStatusAnalytics = (s) =>
  s?.machines?.statusAnalytics ?? DEFAULT_STATUS_ANALYTICS;
export const selectAnalyticsLoading = (s) =>
  s?.machines?.analyticsLoading ?? false;
export const selectAnalyticsError = (s) => s?.machines?.analyticsError ?? null;
export const selectAnalyticsFetched = (s) =>
  s?.machines?.analyticsFetched ?? false;
