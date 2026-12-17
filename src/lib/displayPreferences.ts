export type FontSizePreference =
  | "XS"
  | "SMALL"
  | "MEDIUM"
  | "LARGE"
  | "EXTRA_LARGE"
  | "HUGE";

export type FontFamilyPreference =
  | "INTER"
  | "PLUS_JAKARTA"
  | "IBM_PLEX"
  | "ROBOTO"
  | "SYSTEM"
  | "SERIF"
  | "MONO";

export type ThemePreference =
  | "LIGHT"
  | "WARM"
  | "SLATE"
  | "FOREST"
  | "DARK"
  | "HIGH_CONTRAST";

export interface DisplayPreferences {
  fontSize: FontSizePreference;
  fontFamily: FontFamilyPreference;
  theme: ThemePreference;
}

export const defaultDisplayPreferences: DisplayPreferences = {
  fontSize: "MEDIUM",
  fontFamily: "INTER",
  theme: "LIGHT",
};

const STORAGE_KEY = "taza-display-preferences";

export function loadStoredDisplayPreferences(): DisplayPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultDisplayPreferences;
    const parsed = JSON.parse(raw) as Partial<DisplayPreferences>;
    return {
      fontSize: isFontSize(parsed.fontSize) ? parsed.fontSize : defaultDisplayPreferences.fontSize,
      fontFamily: isFontFamily(parsed.fontFamily) ? parsed.fontFamily : defaultDisplayPreferences.fontFamily,
      theme: isTheme(parsed.theme) ? parsed.theme : defaultDisplayPreferences.theme,
    };
  } catch {
    return defaultDisplayPreferences;
  }
}

export function applyDisplayPreferences(
  preferences: Partial<DisplayPreferences> | undefined,
  persist = true,
) {
  const resolved: DisplayPreferences = {
    fontSize: isFontSize(preferences?.fontSize) ? preferences.fontSize : defaultDisplayPreferences.fontSize,
    fontFamily: isFontFamily(preferences?.fontFamily) ? preferences.fontFamily : defaultDisplayPreferences.fontFamily,
    theme: isTheme(preferences?.theme) ? preferences.theme : defaultDisplayPreferences.theme,
  };

  const root = document.documentElement;
  root.dataset.fontSize = resolved.fontSize;
  root.dataset.fontFamily = resolved.fontFamily;
  root.dataset.theme = resolved.theme;

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute(
      "content",
      resolved.theme === "HIGH_CONTRAST"
        ? "#000000"
        : resolved.theme === "DARK"
          ? "#0b1220"
          : resolved.theme === "FOREST"
            ? "#10392c"
            : "#0f172a",
    );
  }

  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(resolved));
    } catch {
      // Ignore storage quota errors in restricted browser modes.
    }
  }
}

function isFontSize(value: unknown): value is FontSizePreference {
  return (
    value === "XS" ||
    value === "SMALL" ||
    value === "MEDIUM" ||
    value === "LARGE" ||
    value === "EXTRA_LARGE" ||
    value === "HUGE"
  );
}

function isFontFamily(value: unknown): value is FontFamilyPreference {
  return (
    value === "INTER" ||
    value === "PLUS_JAKARTA" ||
    value === "IBM_PLEX" ||
    value === "ROBOTO" ||
    value === "SYSTEM" ||
    value === "SERIF" ||
    value === "MONO"
  );
}

function isTheme(value: unknown): value is ThemePreference {
  return (
    value === "LIGHT" ||
    value === "WARM" ||
    value === "SLATE" ||
    value === "FOREST" ||
    value === "DARK" ||
    value === "HIGH_CONTRAST"
  );
}
