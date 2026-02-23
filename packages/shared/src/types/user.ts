export interface User {
  id: string;
  handle: string;
  color: string;
  createdAt: string;
}

export interface AuthPayload {
  userId: string;
  handle: string;
  color: string;
}

export interface RegisterRequest {
  handle: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}
