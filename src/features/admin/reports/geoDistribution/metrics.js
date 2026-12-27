export const METRICS = {
  customers: { label: "Customers", field: "customer_count" },
  jobs: { label: "Jobs", field: "job_count" },
  revenue: { label: "Revenue", field: "revenue_total" },
};

// customers has a known grand total from the endpoint including unassigned customers,
// Jobs abd Revenue have no such total in the contract, so we fall back to summing what's on screen.
export function getMetricTotal(results, metric, totalCustomers) {
  const { field } = METRICS[metric];
  if (metric === "customers" && totalCustomers) return totalCustomers;
  return results.reduce((sum, place) => sum + (place[field] || 0), 0);
}

export function getShare(value, total) {
  if (!total) return 0;
  return Math.min(Math.max((value || 0) / total, 0), 1);
}
