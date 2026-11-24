export type Theme = "dark" | "light";
const KEY = "agri.theme";

export const themeInitScript = `(function(){try{if(localStorage.getItem('${KEY}')==='light'){document.documentElement.classList.remove('dark')}}catch(e){}})();`;

export function readTheme(): Theme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* storage unavailable */
  }
}
