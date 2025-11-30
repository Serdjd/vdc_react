import {create} from "zustand";

interface AuthStore {
    isLoggedIn: boolean,
    login: () => Promise<void>
    logout: () => void
}

export const useAuthStore = create<AuthStore>((set) => ({
    isLoggedIn: false,
    login: async () => set({ isLoggedIn: true }),
    logout: () => set({ isLoggedIn: false }),
}))