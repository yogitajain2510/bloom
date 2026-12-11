import { createContext, useContext } from 'react';

export const SheetsContext = createContext({
  available: false,
  connected: false,
  phase: 'idle',
  error: '',
  state: {},
  connect: async () => {},
  reconnect: async () => {},
  syncNow: async () => {},
  disconnect: () => {},
});

export const useSheets = () => useContext(SheetsContext);
