// IDMP-87: Stock Management slice.
//
// I deliberately mirrored the shape of `machinesSlice` (selectors named
// selectStockItemsData / selectStockMeta / selectStockStats /
// selectIsItemFormOpen / selectEditItem / selectViewItem, same
// open/close/setX action names) so StockItemsTable / StockFilterBar /
// StockPagination / StockItemFormModal / StockItemViewModal /
// StockItemDeleteModal below are near-identical ports of the Machine
// versions — easier for whoever reviews this to diff against the Machine
// feature and confirm nothing's been reinvented.
//
// KNOWN GAP (flagged for backend, not silently worked around):
// GET /stock/items/ does not return a total count, only the page of rows
// (see StockItemService.get_all_items). Machine's pagination relies on
// `total` from the backend to compute total pages. Until that's added,
// we fetch a wide window (see PAGE_FETCH_LIMIT below) and paginate
// client-side, same trick the old local Inventory.jsx used. Swap this
// for real server-side total once the endpoint returns one.
import { createSlice, createAsyncThunk, createSelector } from "@reduxjs/toolkit";
import stockManagementService from "@/services/stockManagementService";

// Backend caps this at 100 (`limit: int = Query(20, ge=1, le=100)` on
// GET /stock/items/) — anything higher 422s on every single request. Was
// 200 before, which is why every item-list fetch was silently failing.
// See "KNOWN GAP" note above: once the backend returns a real total count,
// this whole client-side-pagination approach goes away and this constant
// with it.
const PAGE_FETCH_LIMIT = 100;

const initialState = {
  items: {
    all: [], // full filtered window fetched from backend (see PAGE_FETCH_LIMIT)
    page: 1,
    itemPerPage: 10,
    search: "",
    categoryFilter: "",
    statusFilter: "", // '', 'active', 'inactive'
    lowStockOnly: false,
    loading: false,
  },
  categories: {
    data: [],
    loading: false,
  },
  movements: {
    data: [],
    loading: false,
    typeFilter: "",
    purposeFilter: "",
  },
  dashboard: {
    cards: {
      total_stock_value: 0,
      available_items: 0,
      low_stock_items: 0,
      out_of_stock_items: 0,
      today_stock_in: 0,
      today_stock_out: 0,
    },
    loading: false,
  },
  ui: {
    isItemFormOpen: false,
    editItem: null,
    viewItem: null,
    deleteTarget: null,

    isCategoryFormOpen: false,
    editCategory: null,
    deactivateCategoryTarget: null,

    isMovementModalOpen: false,
    movementMode: "IN", // 'IN' | 'OUT'
    movementItem: null,
  },
};

// ── Thunks ────────────────────────────────────────────────────────────────

export const fetchStockItemsAsync = createAsyncThunk(
  "stock/fetchItems",
  async (_, { getState }) => {
    const { search, categoryFilter, statusFilter, lowStockOnly } =
      getState().stock.items;
    const data = await stockManagementService.getStockItems({
      item_name: search || undefined,
      category_id: categoryFilter || undefined,
      status: statusFilter || undefined,
      low_stock_only: lowStockOnly || undefined,
      skip: 0,
      limit: PAGE_FETCH_LIMIT,
    });
    return data;
  },
);

export const fetchStockCategoriesAsync = createAsyncThunk(
  "stock/fetchCategories",
  async (includeInactive = true) =>
    stockManagementService.getStockCategories(includeInactive),
);

export const fetchDashboardCardsAsync = createAsyncThunk(
  "stock/fetchDashboardCards",
  async () => stockManagementService.getDashboardCards(),
);

export const fetchMovementHistoryAsync = createAsyncThunk(
  "stock/fetchMovements",
  async (_, { getState }) => {
    const { typeFilter, purposeFilter } = getState().stock.movements;
    return stockManagementService.getMovementHistory({
      movement_type: typeFilter || undefined,
      purpose: purposeFilter || undefined,
      skip: 0,
      limit: 100,
    });
  },
);

const stockSlice = createSlice({
  name: "stock",
  initialState,
  reducers: {
    // -- item list controls --
    setItemPage(state, action) {
      state.items.page = action.payload;
    },
    setItemPerPage(state, action) {
      state.items.itemPerPage = action.payload;
      state.items.page = 1;
    },
    setItemSearch(state, action) {
      state.items.search = action.payload;
      state.items.page = 1;
    },
    setItemCategoryFilter(state, action) {
      state.items.categoryFilter = action.payload;
      state.items.page = 1;
    },
    setItemStatusFilter(state, action) {
      state.items.statusFilter = action.payload;
      state.items.page = 1;
    },
    setLowStockOnly(state, action) {
      state.items.lowStockOnly = action.payload;
      state.items.page = 1;
    },

    // -- item form modal --
    openAddItemForm(state) {
      state.ui.isItemFormOpen = true;
      state.ui.editItem = null;
    },
    openEditItemForm(state, action) {
      state.ui.isItemFormOpen = true;
      state.ui.editItem = action.payload;
    },
    closeItemForm(state) {
      state.ui.isItemFormOpen = false;
      state.ui.editItem = null;
    },
    addNewItem(state, action) {
      state.items.all.unshift(action.payload);
    },
    updateItemInList(state, action) {
      const idx = state.items.all.findIndex((i) => i.id === action.payload.id);
      if (idx !== -1) state.items.all[idx] = action.payload;
    },

    // -- item view modal --
    setViewItem(state, action) {
      state.ui.viewItem = action.payload;
    },
    clearViewItem(state) {
      state.ui.viewItem = null;
    },

    // -- item delete/deactivate --
    setDeleteTarget(state, action) {
      state.ui.deleteTarget = action.payload;
    },
    clearDeleteTarget(state) {
      state.ui.deleteTarget = null;
    },
    removeItemFromList(state, action) {
      state.items.all = state.items.all.filter((i) => i.id !== action.payload);
    },

    // -- stock in / out modal --
    openMovementModal(state, action) {
      const { mode, item } = action.payload;
      state.ui.isMovementModalOpen = true;
      state.ui.movementMode = mode;
      state.ui.movementItem = item || null;
    },
    closeMovementModal(state) {
      state.ui.isMovementModalOpen = false;
      state.ui.movementItem = null;
    },

    // -- category form / deactivate modal --
    openAddCategoryForm(state) {
      state.ui.isCategoryFormOpen = true;
      state.ui.editCategory = null;
    },
    openEditCategoryForm(state, action) {
      state.ui.isCategoryFormOpen = true;
      state.ui.editCategory = action.payload;
    },
    closeCategoryForm(state) {
      state.ui.isCategoryFormOpen = false;
      state.ui.editCategory = null;
    },
    addNewCategory(state, action) {
      state.categories.data.unshift(action.payload);
    },
    updateCategoryInList(state, action) {
      const idx = state.categories.data.findIndex(
        (c) => c.id === action.payload.id,
      );
      if (idx !== -1) state.categories.data[idx] = action.payload;
    },
    setDeactivateCategoryTarget(state, action) {
      state.ui.deactivateCategoryTarget = action.payload;
    },
    clearDeactivateCategoryTarget(state) {
      state.ui.deactivateCategoryTarget = null;
    },
    deactivateCategoryInList(state, action) {
      const cat = state.categories.data.find((c) => c.id === action.payload);
      if (cat) cat.is_active = false;
    },

    // -- movement filters --
    setMovementTypeFilter(state, action) {
      state.movements.typeFilter = action.payload;
    },
    setMovementPurposeFilter(state, action) {
      state.movements.purposeFilter = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStockItemsAsync.pending, (state) => {
        state.items.loading = true;
      })
      .addCase(fetchStockItemsAsync.fulfilled, (state, action) => {
        state.items.loading = false;
        state.items.all = action.payload;
      })
      .addCase(fetchStockItemsAsync.rejected, (state) => {
        state.items.loading = false;
      })

      .addCase(fetchStockCategoriesAsync.pending, (state) => {
        state.categories.loading = true;
      })
      .addCase(fetchStockCategoriesAsync.fulfilled, (state, action) => {
        state.categories.loading = false;
        state.categories.data = action.payload;
      })
      .addCase(fetchStockCategoriesAsync.rejected, (state) => {
        state.categories.loading = false;
      })

      .addCase(fetchDashboardCardsAsync.pending, (state) => {
        state.dashboard.loading = true;
      })
      .addCase(fetchDashboardCardsAsync.fulfilled, (state, action) => {
        state.dashboard.loading = false;
        state.dashboard.cards = action.payload;
      })
      .addCase(fetchDashboardCardsAsync.rejected, (state) => {
        state.dashboard.loading = false;
      })

      .addCase(fetchMovementHistoryAsync.pending, (state) => {
        state.movements.loading = true;
      })
      .addCase(fetchMovementHistoryAsync.fulfilled, (state, action) => {
        state.movements.loading = false;
        state.movements.data = action.payload;
      })
      .addCase(fetchMovementHistoryAsync.rejected, (state) => {
        state.movements.loading = false;
      });
  },
});

export const {
  setItemPage,
  setItemPerPage,
  setItemSearch,
  setItemCategoryFilter,
  setItemStatusFilter,
  setLowStockOnly,
  openAddItemForm,
  openEditItemForm,
  closeItemForm,
  addNewItem,
  updateItemInList,
  setViewItem,
  clearViewItem,
  setDeleteTarget,
  clearDeleteTarget,
  removeItemFromList,
  openMovementModal,
  closeMovementModal,
  openAddCategoryForm,
  openEditCategoryForm,
  closeCategoryForm,
  addNewCategory,
  updateCategoryInList,
  setDeactivateCategoryTarget,
  clearDeactivateCategoryTarget,
  deactivateCategoryInList,
  setMovementTypeFilter,
  setMovementPurposeFilter,
} = stockSlice.actions;

// ── Selectors ────────────────────────────────────────────────────────────
// Raw array straight off state — no derivation, so no new-reference-per-call
// issue. Used by the movement modal's "Stock Item" picker when no item was
// pre-selected (i.e. opened from the page-level Stock In/Out buttons rather
// than a table row).
export const selectAllStockItems = (state) => state.stock.items.all;

// Client-side slice of `items.all` for the current page — see "KNOWN GAP"
// note at the top of this file re: backend total count.
// createSelector memoizes on its inputs (all/page/itemPerPage) so this only
// recomputes — and only returns a new array reference — when one of those
// three actually changes, instead of on every render.
export const selectStockItemsPage = createSelector(
  [
    (state) => state.stock.items.all,
    (state) => state.stock.items.page,
    (state) => state.stock.items.itemPerPage,
  ],
  (all, page, itemPerPage) => {
    const start = (page - 1) * itemPerPage;
    return all.slice(start, start + itemPerPage);
  },
);

export const selectStockItemsMeta = createSelector(
  [
    (state) => state.stock.items.all,
    (state) => state.stock.items.page,
    (state) => state.stock.items.itemPerPage,
    (state) => state.stock.items.search,
    (state) => state.stock.items.categoryFilter,
    (state) => state.stock.items.statusFilter,
  ],
  (all, page, itemPerPage, search, categoryFilter, statusFilter) => ({
    total: all.length,
    page,
    itemPerPage,
    search,
    categoryFilter,
    statusFilter,
  }),
);

export const selectStockItemsLoading = (state) => state.stock.items.loading;
export const selectStockCategories = (state) => state.stock.categories.data;
export const selectStockCategoriesLoading = (state) =>
  state.stock.categories.loading;
export const selectStockMovements = (state) => state.stock.movements.data;
export const selectStockMovementsLoading = (state) =>
  state.stock.movements.loading;
export const selectMovementFilters = createSelector(
  [
    (state) => state.stock.movements.typeFilter,
    (state) => state.stock.movements.purposeFilter,
  ],
  (typeFilter, purposeFilter) => ({ typeFilter, purposeFilter }),
);
export const selectDashboardCards = (state) => state.stock.dashboard.cards;

export const selectIsItemFormOpen = (state) => state.stock.ui.isItemFormOpen;
export const selectEditItem = (state) => state.stock.ui.editItem;
export const selectViewItem = (state) => state.stock.ui.viewItem;
export const selectDeleteTarget = (state) => state.stock.ui.deleteTarget;

export const selectIsMovementModalOpen = (state) =>
  state.stock.ui.isMovementModalOpen;
export const selectMovementMode = (state) => state.stock.ui.movementMode;
export const selectMovementItem = (state) => state.stock.ui.movementItem;

export const selectIsCategoryFormOpen = (state) =>
  state.stock.ui.isCategoryFormOpen;
export const selectEditCategory = (state) => state.stock.ui.editCategory;
export const selectDeactivateCategoryTarget = (state) =>
  state.stock.ui.deactivateCategoryTarget;

export default stockSlice.reducer;

// Don't forget: add `stock: stockReducer` to the root store (same file
// where `machines: machinesReducer` is registered).
