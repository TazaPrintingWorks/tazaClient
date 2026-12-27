/**
 * toastUtils.js
 * Pure helper — no React, no components.
 * Converts any API payload shape into a string[].
 */

export function normalizeMessage(payload) {
  if (!payload) return ["Something went wrong."];

  // Plain string
  if (typeof payload === "string") return [payload];

  // Array — each item may be a string or object
  if (Array.isArray(payload)) {
    return payload.flatMap((item) => {
      if (typeof item === "string") return [item];
      if (typeof item === "object" && item !== null) {
        return [
          item.message ||
            item.msg ||
            item.detail ||
            Object.values(item).find((v) => typeof v === "string") ||
            JSON.stringify(item),
        ];
      }
      return [String(item)];
    });
  }

  // Plain object — common API shapes
  if (typeof payload === "object") {
    if (payload.message) return normalizeMessage(payload.message);
    if (payload.detail) return normalizeMessage(payload.detail);
    if (payload.errors) return normalizeMessage(payload.errors);
    if (payload.msg) return [payload.msg];
    const vals = Object.values(payload).filter((v) => typeof v === "string");
    return vals.length ? vals : ["An unexpected error occurred."];
  }

  return [String(payload)];
}
