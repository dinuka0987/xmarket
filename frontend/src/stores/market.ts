import { create } from 'zustand';
export type ConnectionMode = 'connecting' | 'streaming' | 'polling';
export const useMarketConnection = create<{
  mode: ConnectionMode;
  activeSymbol: string | null;
  setMode: (mode: ConnectionMode) => void;
  setActiveSymbol: (activeSymbol: string | null) => void;
}>((set) => ({
  mode: 'connecting',
  activeSymbol: null,
  setMode: (mode) => set({ mode }),
  setActiveSymbol: (activeSymbol) => set({ activeSymbol }),
}));
