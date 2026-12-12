export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

// The single source of the theme logic. It runs in two places:
// 1. Inline in <head> before the first paint (see themeInitScript).
// 2. In ThemeToggle, to restore the attribute after a dev Strict Mode remount.
// It is serialized with toString(), so it must not use anything outside itself.
export function initTheme(storageKey: string): void {
  let theme: string = "light";
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") {
      theme = saved;
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      theme = "dark";
    }
  } catch {
    // localStorage or matchMedia is unavailable: keep the light default.
  }
  document.documentElement.setAttribute("data-theme", theme);
}

export const themeInitScript = `(${initTheme.toString()})(${JSON.stringify(THEME_STORAGE_KEY)})`;

export function readAppliedTheme(): Theme | null {
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" ? value : null;
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
