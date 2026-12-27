/**
 * Shared display formatter for large numbers.
 * Values >= 1,000 are shown compactly (1k, 1M, 1B, 1T) while
 * smaller values keep their normal readable representation.
 */
export const formatCompactNumber = (value, options = {}) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";

  const decimals = Number.isFinite(options.decimals) ? options.decimals : 1;
  const abs = Math.abs(number);
  const trim = (scaled) =>
    scaled.toFixed(decimals).replace(/\.0+$|(\.\d*[1-9])0+$/, "$1");

  if (abs >= 1_000_000_000_000) return `${trim(number / 1_000_000_000_000)}T`;
  if (abs >= 1_000_000_000) return `${trim(number / 1_000_000_000)}B`;
  if (abs >= 1_000_000) return `${trim(number / 1_000_000)}M`;
  if (abs >= 1_000) return `${trim(number / 1_000)}k`;

  return number.toLocaleString("en-US", {
    maximumFractionDigits: decimals,
  });
};

export const formatCompactCurrency = (value, currency = "ETB") =>
  `${currency} ${formatCompactNumber(value, { decimals: 1 })}`;
