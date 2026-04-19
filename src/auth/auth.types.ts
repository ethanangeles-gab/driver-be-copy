export interface AuthResponseUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

export interface AuthResponse {
  message: string;
  user: AuthResponseUser;
}
