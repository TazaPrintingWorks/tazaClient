import { useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconCircleCheck, IconMail, IconPhone } from "@tabler/icons-react";

import {
  fetchReminderListAsync,
  selectReminderListResults,
  selectReminderListStatus,
  selectReminderListError,
} from "../../../../stateManagement/slices/customerReport/customerReportSlice";
import "./ReminderListSection.css";

export default function ReminderListSection() {
  const dispatch = useDispatch();
  const results = useSelector(selectReminderListResults);
  const status = useSelector(selectReminderListStatus);
  const error = useSelector(selectReminderListError);

  const loadData = useCallback(() => {
    dispatch(fetchReminderListAsync());
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isLoading = status === "loading" || status === "idle";
  const isError = status === "failed";
  const isEmpty = status === "succeeded" && results.length === 0;

  return (
    <section className="reminder-list-section">
      <div className="reminder-list-section__header">
        <h2 className="reminder-list-section__title">
          Customer Reminder List
        </h2>
        <p className="reminder-list-section__subtitle">
          Customers who need a follow-up.
        </p>
      </div>

      {isLoading && <div className="reminder-list-section__skeleton" />}

      {!isLoading && isError && (
        <div className="reminder-list-section__state">
          <IconAlertTriangle size={40} />
          <h3>Couldn&apos;t load the reminder list</h3>
          <p>{typeof error === "string" ? error : "Something went wrong."}</p>
          <button type="button" onClick={loadData}>
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && isEmpty && (
        <div className="reminder-list-section__state">
          <IconCircleCheck size={40} />
          <h3>No customers need follow-up right now</h3>
        </div>
      )}

      {!isLoading && !isError && !isEmpty && (
        <div className="reminder-list-section__table-wrap">
          <table className="reminder-list-section__table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Last Order</th>
                <th>Reason</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {results.map((row, index) => (
                <tr key={`${row.customer}-${index}`}>
                  <td>{row.customer}</td>
                  <td>{row.last_order}</td>
                  <td>{row.reason}</td>
                  <td>
                    <div className="reminder-list-section__actions">
                      <a
                        className="reminder-list-section__action"
                        href={`tel:${row.phone}`}
                      >
                        <IconPhone size={14} />
                        Call
                      </a>
                      {row.email && (
                        <a
                          className="reminder-list-section__action"
                          href={`mailto:${row.email}`}
                        >
                          <IconMail size={14} />
                          Email
                        </a>
                      )}
                    </div>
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
