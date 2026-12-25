import { useSyncExternalStore } from "react";

const refused = new Set<string>();
const listeners = new Set<() => void>();

export function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function keep(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
    refused.delete(key);
  } catch {
    refused.add(key);
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useKept(key: string): boolean {
  return useSyncExternalStore(subscribe, () => !refused.has(key));
}
