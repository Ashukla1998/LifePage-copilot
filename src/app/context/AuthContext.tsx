'use client';

import React, { createContext, useCallback, useContext, useState, useEffect } from 'react';
import { toast } from 'sonner';
import { clearPendingResponses, flushPendingResponses } from '@/lib/pendingResponses';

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
  /** Session ended on the server: log out locally, keeping ratings stored while logged out */
  expireSession: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: false,
  isAuthReady: false,
  user: null,
  login: () => {},
  logout: () => {},
  expireSession: () => {},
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

  // The server session ended (15 min idle) or never existed: forget the login in this tab.
  // Unlike logout(), ratings stored while logged out are kept, so they're sent after the next login.
  const expireSession = useCallback(() => {
    sessionStorage.removeItem('user_data');
    sessionStorage.removeItem('lp_userid');
    setUser(null);
    setIsLoggedIn(false);
  }, []);

  // Logged in (now or on page load): check the server still agrees, then send the ratings
  // given while logged out. `user_data` never expires on its own, the server login does.
  const memberid = user?.memberid;
  useEffect(() => {
    if (!isAuthReady || !isLoggedIn) return;
    let cancelled = false;

    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => res.json())
      .then((session: { loggedIn?: boolean; memberid?: string | null }) => {
        if (cancelled) return;
        const sameMember = !session.memberid || session.memberid === memberid;
        if (session.loggedIn && sameMember) {
          if (memberid) flushPendingResponses(memberid);
        } else {
          expireSession();
          toast.info('Your session has expired. Please log in again.');
        }
      })
      .catch(() => {
        // Network trouble: keep the current state rather than logging out
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthReady, isLoggedIn, memberid, expireSession]);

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
    clearPendingResponses();
    setUser(null);
    setIsLoggedIn(false);
  }, []);

  return (
    <AuthContext.Provider value={{ isLoggedIn, isAuthReady, user, login, logout, expireSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);