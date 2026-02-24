import type {
  AuthResponse,
  RegisterRequest,
  LoginRequest,
  StartRunResponse,
  AddPointsRequest,
  EndRunRequest,
  TerritoryCapture,
  GeoJSONFeatureCollection,
  LeaderboardEntry,
  UserProfile,
} from '@conquer/shared';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

// Auth
export const authApi = {
  register: (data: RegisterRequest) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: LoginRequest) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
};

// Runs
export const runsApi = {
  start: (token: string) =>
    request<StartRunResponse>('/runs/start', { method: 'POST' }, token),

  addPoints: (token: string, data: AddPointsRequest) =>
    request<{ ok: boolean }>('/runs/point', { method: 'POST', body: JSON.stringify(data) }, token),

  end: (token: string, data: EndRunRequest) =>
    request<TerritoryCapture>('/runs/end', { method: 'POST', body: JSON.stringify(data) }, token),
};

// Territories
export const territoriesApi = {
  getByBbox: (west: number, south: number, east: number, north: number) =>
    request<GeoJSONFeatureCollection>(
      `/territories?bbox=${west},${south},${east},${north}`
    ),
};

// Leaderboard
export const leaderboardApi = {
  get: () => request<LeaderboardEntry[]>('/leaderboard'),
};

// Users
export const usersApi = {
  getProfile: (id: string) => request<UserProfile>(`/users/${id}`),
};

export { ApiError };
