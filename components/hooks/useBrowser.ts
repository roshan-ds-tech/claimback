"use client";
import { useCallback, useSyncExternalStore } from "react";

/**
 * Browser-only values read through useSyncExternalStore: the server render (and the first client render, during
 * hydration) sees the server value, then React re-renders with the browser's value. No "set state after mount"
 * effects, and no hydration mismatches.
 */

const never = () => () => {};

/** True in the browser once hydrated; false during server rendering. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

/** A fixed fact about the browser (feature support, the URL it was opened with). `read` must return a primitive. */
export function useBrowserValue<T extends string | number | boolean | null>(read: () => T, serverValue: T): T {
  return useSyncExternalStore(never, read, () => serverValue);
}

// ---------- localStorage, shared by every component that reads the same key ----------
const listeners = new Set<() => void>();
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange); // other tabs
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}
function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode or storage blocked
  }
}

/** A string saved in this browser under `key` (null if none), and a setter that updates every reader. */
export function useStoredString(key: string): [string | null, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => readKey(key),
    () => null,
  );
  const save = useCallback(
    (next: string) => {
      try {
        localStorage.setItem(key, next);
      } catch {
        // not saved, but the page keeps working
      }
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [value, save];
}
