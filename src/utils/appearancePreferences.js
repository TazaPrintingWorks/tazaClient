/** Local, per-user visual and language preferences; never leaks across signed-in accounts. */
export const APPEARANCE_STORAGE_PREFIX = "taza:appearance:v1";
export const APPEARANCE_CHANGED_EVENT = "taza:appearance-changed";

export const DEFAULT_APPEARANCE = Object.freeze({
  theme: "light",
  font: "sora",
  textSize: 100,
  brightness: 100,
  language: "en",
});

export const THEME_OPTIONS = [
  { value: "light", label: "Classic White (Light)", mode: "light" },
  { value: "warm_paper", label: "Warm Paper (Light)", mode: "light" },
  { value: "cool_slate", label: "Cool Slate (Light)", mode: "light" },
  { value: "sage_mist", label: "Sage Mist (Light)", mode: "light" },
  { value: "sandstone", label: "Sandstone Neutral (Light)", mode: "light" },
  { value: "ivory_linen", label: "Ivory Linen (Light)", mode: "light" },
  { value: "sky_frost", label: "Sky Frost (Light)", mode: "light" },
  { value: "rose_stone", label: "Rose Stone (Light)", mode: "light" },
  { value: "dark", label: "Classic Black (Dark)", mode: "dark" },
  { value: "obsidian", label: "Obsidian Night (Dark)", mode: "dark" },
  { value: "midnight_slate", label: "Midnight Charcoal (Dark)", mode: "dark" },
  { value: "forest_noir", label: "Deep Forest (Dark)", mode: "dark" },
  { value: "espresso_dark", label: "Espresso Roast (Dark)", mode: "dark" },
  { value: "graphite_steel", label: "Graphite Steel (Dark)", mode: "dark" },
  { value: "indigo_dusk", label: "Indigo Dusk (Dark)", mode: "dark" },
  { value: "system", label: "Follow Device (Auto)", mode: "system" },
];

export const LANGUAGE_OPTIONS = [
  { value: "en", short: "ENG", label: "English" },
  { value: "am", short: "አማ", label: "አማርኛ (Amharic)" },
  { value: "om", short: "ORM", label: "Afaan Oromoo (Oromiffa)" },
];

export const FONT_OPTIONS = [
  { value: "sora", label: "Sora (Default)" },
  { value: "inter", label: "Inter" },
  { value: "poppins", label: "Poppins" },
  { value: "plus_jakarta", label: "Plus Jakarta Sans" },
  { value: "dm_sans", label: "DM Sans" },
  { value: "manrope", label: "Manrope" },
  { value: "nunito", label: "Nunito" },
  { value: "roboto", label: "Roboto" },
  { value: "open_sans", label: "Open Sans" },
  { value: "lato", label: "Lato" },
  { value: "outfit", label: "Outfit" },
  { value: "montserrat", label: "Montserrat" },
  { value: "merriweather", label: "Merriweather (Serif)" },
  { value: "jetbrains_mono", label: "JetBrains Mono (Monospace)" },
  { value: "system", label: "System / Ethiopic Native" },
];

const VALID_THEMES = new Set(THEME_OPTIONS.map((t) => t.value));
const VALID_FONTS = new Set(FONT_OPTIONS.map((f) => f.value));
const VALID_LANGUAGES = new Set(LANGUAGE_OPTIONS.map((l) => l.value));
const DARK_THEMES = new Set(THEME_OPTIONS.filter((t) => t.mode === "dark").map((t) => t.value));

export function getActiveUserId() {
  try {
    const raw = JSON.parse(localStorage.getItem("user_details") || "null");
    const id = raw?.user?.id;
    return id ? String(id) : null;
  } catch {
    return null;
  }
}

export function appearanceStorageKey(userId = getActiveUserId()) {
  const scope = userId ? `user:${String(userId)}` : "guest";
  return `${APPEARANCE_STORAGE_PREFIX}:${scope}`;
}

export function readAppearance(userId = getActiveUserId()) {
  try {
    const key = appearanceStorageKey(userId);
    const stored = JSON.parse(localStorage.getItem(key) || "null") || {};
    return {
      theme: VALID_THEMES.has(stored.theme) ? stored.theme : DEFAULT_APPEARANCE.theme,
      font: VALID_FONTS.has(stored.font) ? stored.font : DEFAULT_APPEARANCE.font,
      textSize: Math.max(85, Math.min(125, Number(stored.textSize) || DEFAULT_APPEARANCE.textSize)),
      brightness: Math.max(70, Math.min(100, Number(stored.brightness) || DEFAULT_APPEARANCE.brightness)),
      language: VALID_LANGUAGES.has(stored.language) ? stored.language : DEFAULT_APPEARANCE.language,
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function applyAppearance(prefs) {
  if (typeof document === "undefined") return;
  const resolvedPrefs = prefs || DEFAULT_APPEARANCE;
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const resolvedTheme =
    resolvedPrefs.theme === "system" ? (prefersDark ? "dark" : "light") : resolvedPrefs.theme;
  root.dataset.itaTheme = resolvedTheme;
  root.dataset.itaThemeMode = DARK_THEMES.has(resolvedTheme) ? "dark" : "light";
  root.dataset.itaFont = resolvedPrefs.font || DEFAULT_APPEARANCE.font;
  root.dataset.itaLang = resolvedPrefs.language || DEFAULT_APPEARANCE.language;
  root.lang = resolvedPrefs.language || DEFAULT_APPEARANCE.language;
  root.style.fontSize = `${resolvedPrefs.textSize || DEFAULT_APPEARANCE.textSize}%`;
  // An overlay provides app-level dimming without filtering / reparenting fixed dialogs.
  root.style.setProperty(
    "--ita-dimmer",
    (((100 - (resolvedPrefs.brightness || 100)) / 100) * 0.7).toFixed(3),
  );
}

export function saveAppearance(prefs, userId = getActiveUserId()) {
  const sanitized = {
    theme: VALID_THEMES.has(prefs?.theme) ? prefs.theme : DEFAULT_APPEARANCE.theme,
    font: VALID_FONTS.has(prefs?.font) ? prefs.font : DEFAULT_APPEARANCE.font,
    textSize: Math.max(85, Math.min(125, Number(prefs?.textSize) || DEFAULT_APPEARANCE.textSize)),
    brightness: Math.max(70, Math.min(100, Number(prefs?.brightness) || DEFAULT_APPEARANCE.brightness)),
    language: VALID_LANGUAGES.has(prefs?.language) ? prefs.language : DEFAULT_APPEARANCE.language,
  };
  try {
    localStorage.setItem(appearanceStorageKey(userId), JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota issues cleanly.
  }
  applyAppearance(sanitized);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(APPEARANCE_CHANGED_EVENT, { detail: sanitized }));
  }
  return sanitized;
}
