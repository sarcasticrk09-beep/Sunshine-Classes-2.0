import { createContext } from 'react';
import { User, UserRole } from '../types';

export interface LoginResult {
  success: boolean;
  mustChangePassword?: boolean;
  user?: User;
}

export interface RecoveryRequestResult {
  success: boolean;
  message: string;
}

export interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  googleLoading: boolean;
  role: UserRole | null;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  authError: string | null;
  clearAuthError: () => void;
  login: (identifier: string, password: string, remember: boolean) => Promise<LoginResult>;
  registerStudentUser: (details: {
    name: string;
    username?: string;
    phone: string;
    parentName: string;
    parentMobile: string;
    email: string;
    password: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  googleLogin: () => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateProfile: (details: { username: string; email: string; phone: string }) => Promise<User>;
  resetUserPassword?: (
    targetUserId: string,
    targetUsername?: string,
    newPassword?: string
  ) => Promise<{ success: boolean; tempPassword?: string }>;
  unlockUserAccount?: (targetUserId: string, targetUsername?: string) => Promise<void>;
  requestPasswordReset: (identifier: string) => Promise<RecoveryRequestResult>;
  completePasswordRecovery: (newPassword: string) => Promise<{ success: boolean; message: string }>;
  token?: string | null;
}

export const AuthContext = createContext<AuthContextType | null>(null);
