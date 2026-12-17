import { Languages } from "lucide-react";
import { translate, type Language } from "../lib/translations";

export function LanguageSwitch({
  language,
  onChange,
}: {
  language: Language;
  onChange: (language: Language) => void;
}) {
  return (
    <label className="language-dropdown" aria-label={translate(language, "preferredLanguage")}>
      <Languages size={15} aria-hidden="true" />
      <select
        value={language}
        aria-label={translate(language, "preferredLanguage")}
        onChange={(event) => onChange(event.target.value as Language)}
      >
        <option value="en">English</option>
        <option value="am">አማርኛ</option>
      </select>
    </label>
  );
}
