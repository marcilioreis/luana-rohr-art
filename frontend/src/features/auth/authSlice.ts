import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "../../app/store";
import type { User } from "./authApi";

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  permissions: string[];
  roles: string[];
}

const initialState: AuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  permissions: [],
  roles: [],
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{
        user: User;
        token?: string;
        permissions?: string[];
        roles?: string[];
      }>,
    ) => {
      state.user = action.payload.user;
      state.token = action.payload.token || null;
      state.isAuthenticated = true;
      state.isLoading = false;
      state.permissions = action.payload.permissions || [];
      state.roles = action.payload.roles || [];
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.isLoading = false;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
  },
});

export const { setCredentials, logout, setLoading } = authSlice.actions;

/** Verdadeiro se roles/permissões indicam acesso à administração da loja. */
export const isAdminFrom = (
  roles: string[] = [],
  permissions: string[] = [],
): boolean =>
  roles.includes("admin") ||
  permissions.includes("product:manage") ||
  permissions.includes("order:manage");

export const selectIsAdmin = (state: RootState): boolean =>
  isAdminFrom(state.auth.roles, state.auth.permissions);

export default authSlice.reducer;
