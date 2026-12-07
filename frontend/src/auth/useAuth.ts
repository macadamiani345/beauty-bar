import { use } from 'react';
import { AuthContext, type AuthContextValue } from './AuthContext.ts';

export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (!context) {
    throw new Error('useAuth tiene que usarse dentro de <AuthProvider>');
  }
  return context;
}
