import { formatCompactNumber } from "./formatCompactNumber";

export const formatCompactCurrency = (value) =>
  `ETB ${formatCompactNumber(value, { decimals: 1 })}`;
