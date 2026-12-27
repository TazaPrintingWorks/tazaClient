import { createSlice } from "@reduxjs/toolkit";

/**
 * Customer Redux slice.
 *
 * Review fix:
 * - Deactivate no longer needs window.location.reload().
 * - The customer list can be updated in state immediately after soft delete.
 * - This slice is intentionally small so the existing app can adopt it gradually.
 */
const initialState = {
  items: [],
  selectedCustomer: null,
  loading: false,
  error: null,
};

const customerSlice = createSlice({
  name: "customers",
  initialState,
  reducers: {
    setCustomers(state, action) {
      state.items = action.payload;
    },
    setSelectedCustomer(state, action) {
      state.selectedCustomer = action.payload;
    },
    markCustomerInactive(state, action) {
      state.items = state.items.map((customer) =>
        customer.id === action.payload
          ? { ...customer, is_active: false }
          : customer,
      );
    },
    setCustomerLoading(state, action) {
      state.loading = action.payload;
    },
    setCustomerError(state, action) {
      state.error = action.payload;
    },
  },
});

export const {
  setCustomers,
  setSelectedCustomer,
  markCustomerInactive,
  setCustomerLoading,
  setCustomerError,
} = customerSlice.actions;

export default customerSlice.reducer;
