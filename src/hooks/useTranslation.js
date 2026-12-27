import { useSyncExternalStore } from "react";
import {
  APPEARANCE_CHANGED_EVENT,
  readAppearance,
} from "../utils/appearancePreferences";
import { translateText } from "../utils/i18n";

function subscribe(callback) {
  window.addEventListener(APPEARANCE_CHANGED_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(APPEARANCE_CHANGED_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getLangSnapshot() {
  return readAppearance().language || "en";
}

export function useTranslation() {
  const lang = useSyncExternalStore(subscribe, getLangSnapshot, () => "en");
  const t = (text) => translateText(text, lang);
  return { lang, t };
}

export default useTranslation;
