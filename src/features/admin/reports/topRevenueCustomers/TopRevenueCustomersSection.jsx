import { useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconReceiptOff } from "@tabler/icons-react";
import useAuth from "@/hooks/useAuth";

import {
  fetchTopRevenueCustomersAsync,
  selectTopRevenueResults,
  selectTopRevenueStatus,
  selectTopRevenueError,
} from "../../../../stateManagement/slices/customerReport/customerReportSlice";
import "./TopRevenueCustomersSection.css";

export default function TopRevenueCustomersSection() {
  const dispatch = useDispatch();
  const { role } = useAuth();
  const isAssistant = String(role || "").toLowerCase() === "assistant";
  const results = useSelector(selectTopRevenueResults);
  const status = useSelector(selectTopRevenueStatus);
  const error = useSelector(selectTopRevenueError);

  const loadData = useCallback(() => {
    dispatch(fetchTopRevenueCustomersAsync());
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isLoading = status === "loading" || status === "idle";
  const isError = status === "failed";
  const isEmpty = status === "succeeded" && results.length === 0;

  return (
    <section className="top-revenue-section">
      <div className="top-revenue-section__header">
        <h2 className="top-revenue-section__title">
          {isAssistant ? "Top Customers by Orders" : "Top Customers by Revenue"}
        </h2>
        <p className="top-revenue-section__subtitle">
          {isAssistant
            ? "Customers with the highest order activity."
            : "Customers generating the highest revenue."}
        </p>
      </div>

      {isLoading && <div className="top-revenue-section__skeleton" />}

      {!isLoading && isError && (
        <div className="top-revenue-section__state">
          <IconAlertTriangle size={40} />
          <h3>Couldn&apos;t load top revenue customers</h3>
          <p>{typeof error === "string" ? error : "Something went wrong."}</p>
          <button type="button" onClick={loadData}>
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && isEmpty && (
        <div className="top-revenue-section__state">
          <IconReceiptOff size={40} />
          <h3>No data yet</h3>
          <p>No customer revenue has been recorded for this period.</p>
        </div>
      )}

      {!isLoading && !isError && !isEmpty && (
        <div className="top-revenue-section__table-wrap">
          <table className="top-revenue-section__table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Orders</th>
                {!isAssistant && <th>Revenue</th>}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {results.map((row, index) => (
                <tr key={`${row.customer}-${index}`}>
                  <td>{row.customer}</td>
                  <td>{row.orders}</td>
                  {!isAssistant && <td>{row.revenue}</td>}
                  <td>
                    <span
                      className={`top-revenue-section__badge top-revenue-section__badge--${row.status === "Active" ? "active" : "inactive"}`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
