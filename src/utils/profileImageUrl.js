export function normalizeProfileImageUrl(value) {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;

  const apiOrigin = String(import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

  if (/^https?:\/\//i.test(raw)) {
    // Upgrade same-host http URLs to https when app is served over TLS
    try {
      if (typeof window !== "undefined" && window.location.protocol === "https:") {
        const parsed = new URL(raw);
        if (parsed.protocol === "http:" && parsed.hostname === window.location.hostname) {
          parsed.protocol = "https:";
          return parsed.toString();
        }
      }
    } catch {
      // Keep original URL if parsing fails
    }
    return raw;
  }

  if (raw.startsWith("/static/")) {
    return apiOrigin ? `${apiOrigin}${raw}` : raw;
  }

  const cleanFile = raw.replace(/^\/+/, "");
  const relative = cleanFile.includes("/")
    ? `/${cleanFile}`
    : `/static/profile_pictures/${cleanFile}`;
  return apiOrigin ? `${apiOrigin}${relative}` : relative;
}

export default normalizeProfileImageUrl;
