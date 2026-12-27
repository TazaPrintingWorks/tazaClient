export const buildQuery = (params) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      if (value !== "all" && value !== "All") qs.set(key, value);
    }
  });
  return qs.toString();
};
