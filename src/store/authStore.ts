import { create } from "zustand";
import type { User } from "@/lib/auth";

interface AuthStore {
  isLoggedIn: boolean;
  user: User | null;
  setUser: (user: User) => void;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set) => ({
  isLoggedIn: false,
  user: null,
  setUser: (user) => set({ isLoggedIn: true, user }),
  login: async () => set({ isLoggedIn: true }),
  logout: async () => {
    await fetch("/api/auth/logout");
    set({ isLoggedIn: false, user: null });
  },
}));
