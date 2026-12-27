export const PHONE_VALIDATION_MESSAGE =
  "Phone must start with 09 or 07 and be 10 digits, or start with 2519 or 2517 and be 12 digits.";

export function sanitizePhoneInput(value) {
  const digits = String(value || "").replace(/\D/g, "");

  if (digits.startsWith("251")) {
    return digits.slice(0, 12);
  }

  if (digits.startsWith("09") || digits.startsWith("07")) {
    return digits.slice(0, 10);
  }

  if (digits.startsWith("0")) {
    return digits.slice(0, 10);
  }

  return digits.slice(0, 12);
}

export function sanitizeAlphaInput(value) {
  return String(value || "").replace(/[^a-zA-Z\s]/g, "");
}
export function isValidEthiopianPhone(value) {
  const digits = sanitizePhoneInput(value);
  return /^0[79]\d{8}$/.test(digits) || /^251[79]\d{8}$/.test(digits);
}

export function getPhoneMaxLength(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.startsWith("251") ? 12 : 10;
}

export function isNetworkError(error) {
  if (!error) return false;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (error?.code === "ERR_NETWORK" || error?.code === "ECONNABORTED") return true;
  return !error?.response && /network error|failed to fetch|internet disconnected/i.test(String(error?.message || ""));
}

export function getApiErrorMessage(error, fallback = "Something went wrong.") {
  if (error?.userMessage) return error.userMessage;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "You are currently offline. Please check your internet connection and retry.";
  }
  if (!error?.response && (error?.code === "ERR_NETWORK" || /network error/i.test(String(error?.message || "")))) {
    return "Cannot reach the server. Check your internet connection or make sure the API server is running.";
  }
  if (error?.code === "ECONNABORTED") {
    return "The request timed out. Please try again.";
  }
  const detail = error?.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item?.msg || item?.message || String(item)).join(", ");
  }
  if (detail) return detail;
  if (error?.response?.data?.message) return error.response.data.message;
  if (typeof error?.response?.data === "string") return error.response.data;
  return error?.message || fallback;
}
