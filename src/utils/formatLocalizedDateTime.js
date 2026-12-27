export const formatLocalizedDateTime = (
  dateString,
  locale = navigator.language,
) => {
  if (!dateString) return "N/A";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dateString));
};
