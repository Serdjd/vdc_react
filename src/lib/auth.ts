// Shared auth types matching backend OpenAPI schemas

export interface LoginUserRequest {
  email: string;
  password: string;
}

export interface RegisterUserRequest {
  name: string;
  email: string;
  password: string;
}

export interface User {
  id: number | string;
  name: string;
  email: string;
}

export interface LoginResponse {
  token: string;
  user?: User;
}

export const AUTH_COOKIE = "auth_token";

