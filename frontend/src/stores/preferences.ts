import { create } from 'zustand';
import { persist } from 'zustand/middleware';
export const usePreferences = create(
  persist<{ theme: 'dark' | 'light'; setTheme: (theme: 'dark' | 'light') => void }>(
    (set) => ({ theme: 'dark', setTheme: (theme) => set({ theme }) }),
    { name: 'xmarket-preferences' },
  ),
);
