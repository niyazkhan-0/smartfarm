import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import type { AuthUser } from "../services/authService";
import * as authService from "../services/authService";

const AUTH_TOKEN_KEY = "greenhouse_token";
const AUTH_USER_KEY = "greenhouse_user";

function persistAuth(token: string, user: AuthUser) {
  if (typeof window !== "undefined") {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  }
}

function clearPersistedAuth() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
  }
}

function getStoredAuth(): { token: string; user: AuthUser } | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  const userJson = localStorage.getItem(AUTH_USER_KEY);
  if (!token || !userJson) return null;
  try {
    const user = JSON.parse(userJson) as AuthUser;
    return { token, user };
  } catch {
    return null;
  }
}

export interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

const stored = getStoredAuth();

const initialState: AuthState = {
  user: stored?.user ?? null,
  token: stored?.token ?? null,
  isAuthenticated: !!(stored?.token && stored?.user),
  loading: false,
  error: null,
};

export const loginThunk = createAsyncThunk(
  "auth/login",
  async (credentials: authService.LoginCredentials, { rejectWithValue }) => {
    try {
      const data = await authService.login(credentials);
      return data;
    } catch (err) {
      return rejectWithValue(
        err instanceof Error ? err.message : "Login failed"
      );
    }
  }
);

export const signupThunk = createAsyncThunk(
  "auth/signup",
  async (credentials: authService.SignupCredentials, { rejectWithValue }) => {
    try {
      const data = await authService.signup(credentials);
      return data;
    } catch (err) {
      return rejectWithValue(
        err instanceof Error ? err.message : "Sign up failed"
      );
    }
  }
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.error = null;
      clearPersistedAuth();
    },
    restoreFromStorage: (state) => {
      const stored = getStoredAuth();
      if (stored) {
        state.user = stored.user;
        state.token = stored.token;
        state.isAuthenticated = true;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(loginThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
        persistAuth(action.payload.token, action.payload.user);
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? "Login failed";
      })
      // Signup
      .addCase(signupThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(signupThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
        persistAuth(action.payload.token, action.payload.user);
      })
      .addCase(signupThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? "Sign up failed";
      });
  },
});

export const { clearError, logout, restoreFromStorage } = authSlice.actions;
export default authSlice.reducer;
