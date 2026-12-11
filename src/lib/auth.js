import { createContext, useContext } from 'react';

export const AuthContext = createContext({
  enabled: false,
  ready: true,
  user: null,
  error: '',
  guest: false,
  signIn: async () => {},
  signOut: async () => {},
  continueAsGuest: () => {},
});

export const useAuth = () => useContext(AuthContext);
