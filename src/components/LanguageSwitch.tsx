import type { Language } from "../lib/translations";

export function LanguageSwitch({
  language,
  onChange,
}: {
  language: Language;
  onChange: (language: Language) => void;
}) {
  return (
    <div className="language-switch" role="group" aria-label="Language">
      <button
        type="button"
        className={language === "en" ? "selected" : ""}
        aria-pressed={language === "en"}
        onClick={() => onChange("en")}
      >
        EN
      </button>
      <button
        type="button"
        className={language === "am" ? "selected" : ""}
        aria-pressed={language === "am"}
        onClick={() => onChange("am")}
      >
        አማ
      </button>
    </div>
  );
}
