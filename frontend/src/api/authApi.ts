import { apiClient } from './client.js';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  role: string;
  savedPrintIds: number[];
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  address?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string;
  address?: string;
}

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    return apiClient<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    return apiClient<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async me(): Promise<UserProfile> {
    return apiClient<UserProfile>('/auth/me');
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
    return apiClient<UserProfile>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async syncSavedPrints(
    printIds: number[],
  ): Promise<{ savedPrintIds: number[] }> {
    return apiClient<{ savedPrintIds: number[] }>('/auth/saved-prints/sync', {
      method: 'POST',
      body: JSON.stringify({ printIds }),
    });
  },

  async toggleSavedPrint(
    printId: number,
  ): Promise<{ saved: boolean; savedPrintIds: number[] }> {
    return apiClient<{ saved: boolean; savedPrintIds: number[] }>(
      `/auth/saved-prints/${printId}/toggle`,
      {
        method: 'POST',
      },
    );
  },
};
