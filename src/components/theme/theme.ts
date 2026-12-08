"use client";

import * as React from "react";

/**
 * Tema claro/oscuro. La preferencia vive en localStorage ("light" | "dark"; sin valor = sigue al sistema).
 * El script de <head> (ThemeScript) pone `.dark` en <html> antes del primer pintado; acá solo se lee y se cambia.
 */
import { THEME_KEY } from "./theme-script";

export type ThemePref = "light" | "dark" | "system";

function systemDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function apply(dark: boolean) {
  const root = document.documentElement;
  if (root.classList.contains("dark") === dark) return;
  root.classList.add("theme-switching");
  root.classList.toggle("dark", dark);
  // Dos frames: el cambio se pinta sin transiciones y después se restauran
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
}

const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((l) => l());
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* modo privado: solo para esta pestaña */
  }
  apply(pref === "dark" || (pref === "system" && systemDark()));
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (readPref() === "system") apply(mq.matches);
    cb();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_KEY) return;
    const p = readPref();
    apply(p === "dark" || (p === "system" && mq.matches));
    cb();
  };
  mq.addEventListener("change", onSystem);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onStorage);
  };
}

/** `dark` = lo que se ve ahora; `pref` = lo que eligió la persona. En el servidor: claro/sistema. */
export function useTheme() {
  const dark = React.useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  const pref = React.useSyncExternalStore(subscribe, readPref, () => "system" as ThemePref);
  const toggle = React.useCallback(() => setThemePref(dark ? "light" : "dark"), [dark]);
  return { dark, pref, setPref: setThemePref, toggle };
}
