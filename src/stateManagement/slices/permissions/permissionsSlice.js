import { createAsyncThunk, createSlice, current } from "@reduxjs/toolkit";
import permissionService from "./permissionService";
import { getApiErrorMessage } from "../../../utils/phoneInput";

export const fetchPermissionsAsync = createAsyncThunk(
  "permissions/fetchPermissions",
  async (_, thunkAPI) => {
    try {
      return await permissionService.fetchPermissions();
    } catch (error) {
      return thunkAPI.rejectWithValue(getApiErrorMessage(error, "Failed to load permissions"));
    }
  },
);

export const savePermissionChangesAsync = createAsyncThunk(
  "permissions/saveChanges",
  async (_, thunkAPI) => {
    try {
      const { permissions, changed } = thunkAPI.getState().permissions;
      const updates = changed
        .map((key) => {
          const [permName, role] = key.split("::");
          const perm = permissions.find((p) => p.name === permName);
          const roleData = perm?.roles?.find(
            (r) => String(r.role || "").toLowerCase() === String(role).toLowerCase(),
          );
          if (!perm || !roleData) return null;
          return {
            permission_name: permName,
            role,
            is_granted: Boolean(roleData.is_granted),
            is_limited: Boolean(roleData.is_limited),
          };
        })
        .filter(Boolean);
      const updated = await permissionService.saveRoleChanges(updates);
      return updated;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        getApiErrorMessage(error, "Failed to save permissions"),
      );
    }
  },
);

const initialState = {
  permissions: [],
  original: [],
  changed: [],
  loading: false,
  saving: false,
  error: null,
};

const permissionsSlice = createSlice({
  name: "permissions",
  initialState,
  reducers: {
    togglePermissionRole: (state, action) => {
      const { permName, roleKey } = action.payload;
      const perm = state.permissions.find((p) => p.name === permName);
      if (!perm) return;
      if (!Array.isArray(perm.roles)) perm.roles = [];
      let roleData = perm.roles.find(
        (r) => String(r.role || "").toLowerCase() === String(roleKey).toLowerCase(),
      );
      if (!roleData) {
        roleData = { role: roleKey, is_granted: true, is_limited: false };
        perm.roles.push(roleData);
      } else {
        roleData.is_granted = !roleData.is_granted;
      }

      const key = `${permName}::${roleKey}`;
      const idx = state.changed.indexOf(key);
      if (idx === -1) state.changed.push(key);
      else state.changed.splice(idx, 1);
    },
    discardChanges: (state) => {
      state.permissions = JSON.parse(JSON.stringify(current(state.original)));
      state.changed = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPermissionsAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPermissionsAsync.fulfilled, (state, action) => {
        state.loading = false;
        state.permissions = action.payload;
        state.original = structuredClone(action.payload);
        state.changed = [];
      })
      .addCase(fetchPermissionsAsync.rejected, (state, action) => {
        state.loading = false;
        state.permissions = [];
        state.original = [];
        state.error = action.payload;
      })
      .addCase(savePermissionChangesAsync.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(savePermissionChangesAsync.fulfilled, (state, action) => {
        state.saving = false;
        if (Array.isArray(action.payload) && action.payload.length) {
          state.permissions = action.payload;
          state.original = structuredClone(action.payload);
        } else {
          state.original = JSON.parse(JSON.stringify(current(state.permissions)));
        }
        state.changed = [];
      })
      .addCase(savePermissionChangesAsync.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      });
  },
});

export default permissionsSlice.reducer;
export const { togglePermissionRole, discardChanges } = permissionsSlice.actions;

export const selectPermissions = (state) => state.permissions.permissions;
export const selectPermissionsLoading = (state) => state.permissions.loading;
export const selectPermissionsSaving = (state) => state.permissions.saving;
export const selectPermissionsError = (state) => state.permissions.error;
export const selectChangedPermissionKeys = (state) => state.permissions.changed;
