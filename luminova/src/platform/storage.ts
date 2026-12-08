import type { StateStorage } from "zustand/middleware";

/**
 * Save-game storage adapter. Web: localStorage. A native build replaces this
 * with the platform's key-value store (and later cloud save) without touching
 * game code.
 */
export const saveStorage: StateStorage = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* storage full or unavailable (private mode): play on without saving */
    }
  },
  removeItem: (key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};
