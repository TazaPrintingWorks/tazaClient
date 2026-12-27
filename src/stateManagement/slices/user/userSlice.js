// usersSlice.js

import {
  createAsyncThunk,
  createSelector,
  createSlice,
} from "@reduxjs/toolkit";

import usersService from "./userService";

/*
|--------------------------------------------------------------------------
| Thunk
|--------------------------------------------------------------------------
*/

export const fetchUsersAsync = createAsyncThunk(
  "users/fetchUsers",
  async (_, thunkAPI) => {
    try {
      return await usersService.fetchUsers();
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message || "Something went wrong");
    }
  },
);

export const deleteUserAsync = createAsyncThunk(
  "users/deleteUser",
  async (id, thunkAPI) => {
    try {
      await usersService.deleteUser(id);
      return id;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.response?.data || error.message || "Unable to delete user",
      );
    }
  },
);

/*
|--------------------------------------------------------------------------
| Slice
|--------------------------------------------------------------------------
*/

const initialState = {
  users: [],
  loading: false,
  error: null,
};

const usersSlice = createSlice({
  name: "users",
  initialState,
  reducers: {
    addNewUser: (state, action) => {
      state.users = [...state.users, action.payload];
    },
    updateExistingUser: (state, action) => {
      state.users = state.users.map((user) =>
        user.id === action.payload.id ? action.payload : user,
      );
    },
    softDeleteUser: (state, action) => {
      state.users = state.users.map((user) =>
        user.id === action.payload
          ? { ...user, account_status: "disabled" }
          : user,
      );
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchUsersAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })

      .addCase(fetchUsersAsync.fulfilled, (state, action) => {
        state.loading = false;
        state.users = action.payload;
      })

      .addCase(fetchUsersAsync.rejected, (state, action) => {
        state.loading = false;
        state.users = [];
        state.error = action.payload;
      })
      .addCase(deleteUserAsync.fulfilled, (state, action) => {
        state.users = state.users.map((user) =>
          user.id === action.payload
            ? { ...user, account_status: "disabled" }
            : user,
        );
      });
  },
});

export default usersSlice.reducer;

// selectors
export const selectUsers = (state) => state.users.users;
export const selectUsersLoading = (state) => state.users.loading;

// Export actions
export const { updateExistingUser, addNewUser, softDeleteUser } = usersSlice.actions;

/*
|--------------------------------------------------------------------------
| Stats Selector (Memoized like useMemo)
|--------------------------------------------------------------------------
*/
export const selectUserStats = createSelector([selectUsers], (users) => ({
  total: users.length,
  active: users.filter((u) => u.account_status === "active").length,
  suspended: users.filter((u) => u.account_status === "suspended").length,
  disabled: users.filter((u) => u.account_status === "disabled").length,
  pending: users.filter((u) => u.account_status === "pending").length,
}));
