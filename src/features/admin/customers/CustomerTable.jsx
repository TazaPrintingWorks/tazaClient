import { Fragment, useState } from "react";
import CustomerActions from "./CustomerActions";

/**
 * Customer table.
 *
 * Review fix:
 * - Passes onCustomerDeactivated callback down to action buttons so the UI updates
 *   from React state instead of using window.location.reload().
 * - Fragment key is placed correctly to avoid React list warnings.
 */
export default function CustomerTable({
  customers,
  loading,
  onCustomerDeactivated,
}) {
  const [expandedRow, setExpandedRow] = useState(null);

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>No</th>
            <th>Full Name</th>
            <th>Phone</th>
            <th>Email</th>
            <th>Type</th>
            <th>Region</th>
            <th>City</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {customers.map((customer, index) => (
            <Fragment key={customer.id}>
              <tr>
                <td>{index + 1}</td>
                <td>{customer.full_name}</td>
                <td>{customer.phone}</td>
                <td>{customer.email || "-"}</td>
                <td>
                  <span className={`type-${customer.customer_type}`}>
                    {customer.customer_type}
                  </span>
                </td>
                <td>{customer.region || "-"}</td>
                <td>{customer.city}</td>
                <td>
                  <span
                    className={
                      customer.is_active ? "status-active" : "status-inactive"
                    }
                  >
                    {customer.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td>
                  <CustomerActions
                    customer={customer}
                    onViewToggle={() =>
                      setExpandedRow(
                        expandedRow === customer.id ? null : customer.id,
                      )
                    }
                    onDeactivate={onCustomerDeactivated}
                  />
                </td>
              </tr>

              {expandedRow === customer.id && (
                <tr className="details-row">
                  <td colSpan="9">
                    <div className="customer-details">
                      <p>
                        <strong>Name:</strong> {customer.full_name}
                      </p>
                      <p>
                        <strong>Phone:</strong> {customer.phone}
                      </p>
                      <p>
                        <strong>Email:</strong> {customer.email || "N/A"}
                      </p>
                      <p>
                        <strong>Region:</strong> {customer.region || "N/A"}
                      </p>
                      <p>
                        <strong>City:</strong> {customer.city}
                      </p>
                      <p>
                        <strong>Sub City:</strong> {customer.sub_city || "N/A"}
                      </p>
                      <p>
                        <strong>Woreda:</strong> {customer.woreda || "N/A"}
                      </p>
                      <p>
                        <strong>Kebele:</strong> {customer.kebele || "N/A"}
                      </p>
                      <p>
                        <strong>Address Note:</strong>{" "}
                        {customer.address_note || "N/A"}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
