import type { Language } from "./translations";

export type CalendarPreference = "GREGORIAN" | "ETHIOPIAN";
export type DateDisplayStyle = "date" | "fullDate" | "dateTime" | "time" | "digitalTime";

/**
 * Formats a date using the signed-in user's language and calendar preference.
 * All application dates use Addis Ababa time so office and floor screens agree.
 */
export function formatDateForUser(
  value: string | Date | null | undefined,
  language: Language,
  calendarMode: CalendarPreference = "GREGORIAN",
  style: DateDisplayStyle = "date",
): string {
  if (!value) return "—";

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const locale = language === "am" ? "am-ET" : "en-ET";
  const calendar = calendarMode === "ETHIOPIAN" ? "ethiopic" : "gregory";
  const common: Intl.DateTimeFormatOptions = {
    timeZone: "Africa/Addis_Ababa",
    calendar,
  };

  // Explicit year/month/day parts keep the Ethiopic date clean without a redundant ERA1 suffix.
  const options: Intl.DateTimeFormatOptions = style === "fullDate"
    ? { ...common, weekday: "long", year: "numeric", month: "long", day: "numeric" }
    : style === "dateTime"
      ? { ...common, year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }
      : style === "digitalTime"
        ? { ...common, hour: "2-digit", minute: "2-digit", second: "2-digit" }
        : style === "time"
          ? { ...common, hour: "2-digit", minute: "2-digit" }
          : { ...common, year: "numeric", month: "short", day: "numeric" };

  const formatter = new Intl.DateTimeFormat(locale, options);
  // Some English ICU locales append the Ethiopic "ERA1" label; keep the calendar date itself.
  return formatter.formatToParts(date)
    .filter((part) => part.type !== "era")
    .map((part) => part.value)
    .join("")
    .trim();
}
