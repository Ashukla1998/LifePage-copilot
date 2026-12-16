'use client';

import React, { createContext, useCallback, useContext, useState, useEffect } from 'react';

// Exact interface matching your API response
export interface UserData {
  name: string;
  email: string;
  phone: string;
  city: string;
  designation: string;
  organisation: string;
  intro: string;
  profilepic: string;
  balance_net: number;
  memberid: string;
}

interface AuthContextType {
  isLoggedIn: boolean;
  // True once the stored session has been read; guards must wait for this
  isAuthReady: boolean;
  user: UserData | null;
  login: (userData: UserData) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: false,
  isAuthReady: false,
  user: null,
  login: () => {},
  logout: () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [user, setUser] = useState<UserData | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);

  // Load user from storage on initial page render
  useEffect(() => {
    try {
      const savedUser = sessionStorage.getItem('user_data');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        setIsLoggedIn(true);
      }
    } catch (e) {
      console.error('Failed to parse stored user data', e);
    }
    setIsAuthReady(true);
  }, []);

  // Stable identities: pages list these in effect dependencies
  const login = useCallback((userData: UserData) => {
    sessionStorage.setItem('user_data', JSON.stringify(userData));
    sessionStorage.setItem('lp_userid', userData.memberid);
    setUser(userData);
    setIsLoggedIn(true);
  }, []);

  const logout = useCallback(() => {
    // Drop the server-held `secret` token too (like PHP's session_destroy)
    fetch('/api/auth/logout', { method: 'POST' }).catch((err) => console.error('Logout error:', err));
    sessionStorage.removeItem('user_data');
    sessionStorage.removeItem('lp_userid');
    setUser(null);
    setIsLoggedIn(false);
  }, []);

  return (
    <AuthContext.Provider value={{ isLoggedIn, isAuthReady, user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);