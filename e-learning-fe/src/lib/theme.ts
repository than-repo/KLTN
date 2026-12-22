const storageKey = "elearning-theme";
const systemDarkQuery = "(prefers-color-scheme: dark)";

export type ThemePreference = "light" | "dark" | "system";

export const themeInitializationScript = `
(() => {
  const root = document.documentElement;
  const system = window.matchMedia("${systemDarkQuery}");

  function applyTheme() {
    const preference = root.dataset.themePreference;
    root.dataset.theme = preference === "light" || preference === "dark"
      ? preference
      : system.matches ? "dark" : "light";
  }

  function loadPreference() {
    let preference;
    try {
      preference = localStorage.getItem("${storageKey}")
        ?? localStorage.getItem("learning-workspace-theme");
    } catch {
      // Follow the system when storage is unavailable.
    }
    root.dataset.themePreference =
      preference === "light" || preference === "dark" ? preference : "system";
    applyTheme();
  }

  loadPreference();
  system.addEventListener("change", applyTheme);
  window.addEventListener("storage", (event) => {
    if (event.key === "${storageKey}" || event.key === null) loadPreference();
  });
})();
`;

export function getThemePreference(): ThemePreference {
  const preference = document.documentElement.dataset.themePreference;
  return preference === "light" || preference === "dark" ? preference : "system";
}

export function subscribeToThemePreference(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme-preference"],
  });
  return () => observer.disconnect();
}

export function setThemePreference(preference: ThemePreference) {
  const root = document.documentElement;
  root.dataset.themePreference = preference;
  const systemTheme = window.matchMedia(systemDarkQuery).matches ? "dark" : "light";
  root.dataset.theme =
    preference === "system" ? systemTheme : preference;

  try {
    localStorage.setItem(storageKey, preference);
  } catch {
    // The selection still applies to the current page.
  }
}

export function toggleTheme() {
  setThemePreference(
    document.documentElement.dataset.theme === "dark" ? "light" : "dark",
  );
}
