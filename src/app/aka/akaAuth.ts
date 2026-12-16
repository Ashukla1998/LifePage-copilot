'use client';

import { useMemo, useSyncExternalStore } from 'react';
import type { UserData } from '../context/AuthContext';

// The AKA admin login is separate from the main website login: its own storage key (and its
// own server token cookie, see /api/auth/login `scope: "aka"`), so logging in on /aka never
// shows the user as logged in on the main site, and vice versa.
const AKA_USER_KEY = 'aka_user_data';
const CHANGE_EVENT = 'aka-auth-change';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

const readRaw = () => sessionStorage.getItem(AKA_USER_KEY);

export function akaLogin(user: UserData) {
  sessionStorage.setItem(AKA_USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function akaLogout() {
  fetch('/api/auth/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: 'aka' }),
  }).catch((err) => console.error('AKA logout error:', err));
  sessionStorage.removeItem(AKA_USER_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** The AKA session. `isReady` is false until the browser storage has been read. */
export function useAkaAuth(): { isReady: boolean; user: UserData | null } {
  const isReady = useSyncExternalStore(subscribe, () => true, () => false);
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);

  const user = useMemo(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserData;
    } catch {
      return null;
    }
  }, [raw]);

  return { isReady, user };
}
