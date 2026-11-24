export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data: T;
  message?: string;
  statusCode?: number;
  timestamp?: string;
}

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function resolveApiBaseUrl(rawUrl?: string): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return '/api';
  }

  const withoutTrailingSlash = trimmed.replace(/\/+$/, '');
  if (/^https?:\/\//i.test(withoutTrailingSlash)) {
    try {
      const parsed = new URL(withoutTrailingSlash);
      if (parsed.pathname === '' || parsed.pathname === '/') {
        return `${withoutTrailingSlash}/api`;
      }
    } catch {
      // Fall through to cleaned string if URL parsing fails
    }
  }

  return withoutTrailingSlash;
}

export const AUTH_TOKEN_STORAGE_KEY = 'zestwell:auth_token:v1';

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore private mode storage errors
  }
}

const API_BASE_URL = resolveApiBaseUrl(import.meta.env?.VITE_API_URL);

export async function apiClient<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = getStoredAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  const config: RequestInit = {
    credentials: 'include',
    ...options,
    headers,
  };

  try {
    const res = await fetch(url, config);
    const contentType = res.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      const fallbackText = await res.text().catch(() => '');
      throw new ApiError(
        res.ok
          ? 'Unexpected non-JSON response from API server'
          : `Request failed with status ${res.status}`,
        res.status,
        fallbackText.slice(0, 200),
      );
    }

    const json: ApiEnvelope<T> = await res.json();

    if (!res.ok || json.success === false) {
      throw new ApiError(
        json.message || `Request failed with status ${res.status}`,
        res.status,
        json,
      );
    }

    return json.data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    const message =
      error instanceof Error ? error.message : 'Unknown network error';
    throw new ApiError(message, 0, error);
  }
}
