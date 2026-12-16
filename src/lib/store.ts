"use client";
import { useSyncExternalStore } from "react";
import { initial } from "./demo";
import type { DemoState } from "./model";

// Preview-only store: the whole demo lives in this browser's localStorage. Nothing is sent anywhere.
// useSyncExternalStore renders the fixtures on the server and during hydration, then the saved copy.
const KEY = "print-demo-v2";
let state: DemoState | null = null;
const listeners = new Set<() => void>();

function read(): DemoState {
  if (state) return state;
  let next = initial;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) next = { ...initial, ...JSON.parse(raw) };
  } catch {}
  state = next;
  return next;
}

function emit() { listeners.forEach((l) => l()); }

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { state = null; listener(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

export function useDemo(): DemoState {
  return useSyncExternalStore(subscribe, read, () => initial);
}

export function update(fn: (d: DemoState) => DemoState) {
  state = fn(read());
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  emit();
}

export function toggle(key: "saved" | "following" | "liked", id: string) {
  update((d) => ({ ...d, [key]: d[key].includes(id) ? d[key].filter((x) => x !== id) : [...d[key], id] }));
}

export function resetDemo() {
  state = initial;
  try { localStorage.removeItem(KEY); } catch {}
  emit();
}

const noop = () => () => {};
/** Today's date (YYYY-MM-DD) in the browser; null while rendering on the server. */
export function useToday(): string | null {
  return useSyncExternalStore(noop, () => new Date().toISOString().slice(0, 10), () => null);
}
