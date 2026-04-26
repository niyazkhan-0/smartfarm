import { getApiUrl, API_BASE } from "./api";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignupCredentials {
  user_name: string;
  email: string;
  password: string;
  phone_number?: string;
}

export interface AuthUser {
  user_id: string;
  user_name: string;
  email: string;
  phone_number?: string | null;
  role?: "admin" | "user";
}

export interface LoginResponse {
  user: AuthUser;
  token: string;
}

export interface SignupResponse {
  user?: AuthUser;
  token?: string;
  message?: string;
}

const networkErrorMessage = `Cannot connect to server. Make sure the backend is running at ${API_BASE.replace("/api", "")} (e.g. \`npm run dev\` in greenhouse-backend).`;

async function handleResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = (data as { message?: string; error?: string }).message ?? (data as { message?: string; error?: string }).error ?? fallbackError;
    throw new Error(message);
  }
  return data as T;
}

/**
 * Login: POST /api/auth/login
 * Returns { user, token } or throws with message.
 */
export async function login(
  credentials: LoginCredentials
): Promise<LoginResponse> {
  try {
    const res = await fetch(getApiUrl("auth/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
    return handleResponse<LoginResponse>(res, "Login failed");
  } catch (err) {
    if (err instanceof TypeError && (err.message === "Failed to fetch" || err.message?.includes("fetch"))) {
      throw new Error(networkErrorMessage);
    }
    throw err;
  }
}

/**
 * Signup: POST /api/auth/signup
 * Returns backend response or throws with message.
 */
export async function signup(
  credentials: SignupCredentials
): Promise<SignupResponse> {
  const body: Record<string, string> = {
    user_name: credentials.user_name,
    email: credentials.email,
    password: credentials.password,
  };
  if (credentials.phone_number?.trim()) {
    body.phone_number = credentials.phone_number.trim();
  }

  try {
    const res = await fetch(getApiUrl("auth/signup"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return handleResponse<SignupResponse>(res, "Sign up failed");
  } catch (err) {
    if (err instanceof TypeError && (err.message === "Failed to fetch" || err.message?.includes("fetch"))) {
      throw new Error(networkErrorMessage);
    }
    throw err;
  }
}
