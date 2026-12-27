import { useState } from "react";
import useAuth from "@/hooks/useAuth";
import useModalLock from "@/component/lockedModal/useModalLock";
import {
  FiX,
  FiUser,
  FiPhone,
  FiMail,
  FiMapPin,
  FiCalendar,
  FiClock,
  FiPrinter,
  FiTag,
  FiDollarSign,
  FiCheckCircle,
  FiAlertCircle,
  FiFileText,
  FiSettings,
  FiPackage,
} from "react-icons/fi";
import "./JobDetailViewer.css";
import { IconEye } from "@tabler/icons-react";
import { formatCompactNumber } from "@/utils/formatCompactNumber";

const formatDate = (dateStr) => {
  if (!dateStr) return "N/A";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "N/A";
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatMoney = (amount) => {
  if (amount === null || amount === undefined) return "N/A";
  return `ETB ${formatCompactNumber(amount, { decimals: 1 })}`;
};

const statusClassMap = {
  APPROVED: "jdm-badge-success",
  PENDING: "jdm-badge-warning",
  REJECTED: "jdm-badge-error",
  PARTIAL: "jdm-badge-warning",
  PAID: "jdm-badge-success",
  UNPAID: "jdm-badge-error",
};

const StatusBadge = ({ status }) => {
  const cls = statusClassMap[status] || "jdm-badge-neutral";
  return <span className={`jdm-badge ${cls}`}>{status || "N/A"}</span>;
};

const InfoRow = ({ icon, label, value }) => (
  <div className="jdm-info-row">
    <div className="jdm-info-icon">{icon}</div>
    <div className="jdm-info-text">
      <span className="jdm-info-label">{label}</span>
      <span className="jdm-info-value">{value || "N/A"}</span>
    </div>
  </div>
);

const JobDetailModal = ({ job }) => {
  const [isVisible, setIsVisible] = useState(false);
  const { role } = useAuth();
  const isAssistant = String(role || "").toLowerCase() === "assistant";
  const { lockClassName, overlayProps, containerProps } = useModalLock(isVisible, { autoFocus: false });
  if (!job) return null;

  const onClose = () => {
    setIsVisible(false);
  };

  const { customer, machine, price_record, creator, stock_items } = job;

  return (
    <>
      <button
        type="button"
        className="job-action-btn job-action-view"
        title="View"
        onClick={() => setIsVisible(true)}
      >
        <IconEye size={15} stroke={2} />
      </button>
      {isVisible && (
        <div className="jdm-overlay" role="presentation" {...overlayProps}>
          <div
            className={`jdm-modal ${lockClassName}`.trim()}
            role="dialog"
            aria-modal="true"
            {...containerProps}
          >
            {/* Header */}
            <div className="jdm-header">
              <div className="jdm-header-left">
                <div className="jdm-header-icon">
                  <FiPrinter />
                </div>
                <div>
                  <h2 className="jdm-title">{job.job_number}</h2>
                </div>
              </div>
              <button
                className="jdm-close-btn"
                onClick={onClose}
                aria-label="Close"
              >
                <FiX />
              </button>
            </div>

            <div className="jdm-body">
              {/* Status row */}
              <div className="jdm-status-row">
                <StatusBadge status={job.job_status} />
                <span
                  className={`jdm-priority jdm-priority-${job.job_priority}`}
                >
                  {job.job_priority} priority
                </span>
                {job.design_required && (
                  <span className="jdm-tag">Design Required</span>
                )}
              </div>
              {/* Job Overview */}
              <section className="jdm-section">
                <h3 className="jdm-section-title">
                  <FiFileText className="jdm-section-title-icon" /> Job Overview
                </h3>
                <div className="jdm-grid">
                  <InfoRow
                    icon={<FiTag />}
                    label="Quantity"
                    value={`${job.quantity} ${job.unit}`}
                  />
                  <InfoRow
                    icon={<FiCalendar />}
                    label="Start Date"
                    value={formatDate(job.start_date)}
                  />
                  <InfoRow
                    icon={<FiClock />}
                    label="Due Date"
                    value={formatDate(job.due_date)}
                  />
                  <InfoRow
                    icon={<FiSettings />}
                    label="Material Owner"
                    value={job.material_owner}
                  />
                  <InfoRow
                    icon={<FiTag />}
                    label="Material Used"
                    value={job.material_used}
                  />
                  <InfoRow icon={<FiTag />} label="Color" value={job.color} />
                  <InfoRow icon={<FiTag />} label="Finish" value={job.finish} />
                  <InfoRow icon={<FiTag />} label="Size" value={job.size} />
                </div>
              </section>
              {/* Description */}
              {job.job_description && (
                <section className="jdm-section">
                  <h3 className="jdm-section-title">
                    <FiFileText className="jdm-section-title-icon" /> Job
                    Description
                  </h3>
                  <pre className="jdm-description-box">
                    {job.job_description}
                  </pre>
                </section>
              )}
              {/* Customer */}
              {customer && (
                <section className="jdm-section">
                  <h3 className="jdm-section-title">
                    <FiUser className="jdm-section-title-icon" /> Customer
                  </h3>
                  <div className="jdm-grid">
                    <InfoRow
                      icon={<FiUser />}
                      label="Full Name"
                      value={customer.full_name}
                    />
                    <InfoRow
                      icon={<FiTag />}
                      label="Customer ID"
                      value={customer.customer_id}
                    />
                    <InfoRow
                      icon={<FiPhone />}
                      label="Phone"
                      value={customer.phone}
                    />
                    <InfoRow
                      icon={<FiMail />}
                      label="Email"
                      value={customer.email}
                    />
                    <InfoRow
                      icon={<FiTag />}
                      label="Customer Type"
                      value={customer.customer_type}
                    />
                    <InfoRow
                      icon={<FiMapPin />}
                      label="Location"
                      value={[customer.city, customer.region]
                        .filter(Boolean)
                        .join(", ")}
                    />
                    <InfoRow
                      icon={<FiFileText />}
                      label="Address Note"
                      value={customer.address_note}
                    />
                  </div>
                </section>
              )}
              {/* Machine */}
              {machine && (
                <section className="jdm-section">
                  <h3 className="jdm-section-title">
                    <FiSettings className="jdm-section-title-icon" /> Machine
                  </h3>
                  <div className="jdm-grid">
                    <InfoRow
                      icon={<FiTag />}
                      label="Machine Name"
                      value={machine.machine_name}
                    />
                    <InfoRow
                      icon={<FiTag />}
                      label="Machine Code"
                      value={machine.machine_code}
                    />
                    <InfoRow
                      icon={<FiTag />}
                      label="Type"
                      value={machine.machine_type}
                    />
                    <InfoRow
                      icon={<FiMapPin />}
                      label="Location"
                      value={machine.location}
                    />
                    <InfoRow
                      icon={
                        machine.status === "active" ? (
                          <FiCheckCircle />
                        ) : (
                          <FiAlertCircle />
                        )
                      }
                      label="Status"
                      value={machine.status}
                    />
                    {machine.last_service && (
                      <InfoRow
                        icon={<FiCalendar />}
                        label="Last Service"
                        value={formatDate(machine.last_service)}
                      />
                    )}
                    {machine.next_service && (
                      <InfoRow
                        icon={<FiCalendar />}
                        label="Next Service"
                        value={formatDate(machine.next_service)}
                      />
                    )}
                    {machine.purchase_date && (
                      <InfoRow
                        icon={<FiCalendar />}
                        label="Purchase Date"
                        value={formatDate(machine.purchase_date)}
                      />
                    )}
                  </div>
                  {machine.notes && (
                    <pre
                      className="jdm-description-box"
                      style={{ marginTop: 12 }}
                    >
                      {machine.notes}
                    </pre>
                  )}
                </section>
              )}

              {/* Stock Items / Materials Used */}
              {stock_items && stock_items.length > 0 && (
                <section className="jdm-section">
                  <h3 className="jdm-section-title">
                    <FiPackage className="jdm-section-title-icon" /> Materials
                    Used
                  </h3>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    {stock_items.map((entry) => {
                      const item = entry.stock_item || {};
                      const lineCost =
                        item.unit_cost != null
                          ? entry.quantity_used * item.unit_cost
                          : null;
                      return (
                        <div
                          key={entry.stock_item_id}
                          className="jdm-price-card"
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: 8,
                            }}
                          >
                            <span
                              style={{
                                fontWeight: 700,
                                color: "var(--text-primary)",
                              }}
                            >
                              {item.item_name || item.item_code}
                            </span>
                          </div>
                          <div className="jdm-grid">
                            <InfoRow
                              icon={<FiTag />}
                              label="Item Code"
                              value={item.item_code}
                            />
                            <InfoRow
                              icon={<FiPackage />}
                              label="Quantity Used"
                              value={`${entry.quantity_used} ${item.unit || ""}`.trim()}
                            />
                            {!isAssistant && (
                              <InfoRow
                                icon={<FiDollarSign />}
                                label="Unit Cost"
                                value={formatMoney(item.unit_cost)}
                              />
                            )}
                            {!isAssistant && (
                              <InfoRow
                                icon={<FiDollarSign />}
                                label="Cost for This Job"
                                value={formatMoney(lineCost)}
                              />
                            )}
                            <InfoRow
                              icon={<FiPackage />}
                              label="Available Quantity"
                              value={`${item.available_quantity ?? "N/A"} ${
                                item.unit || ""
                              }`.trim()}
                            />
                            {!isAssistant && (
                              <InfoRow
                                icon={<FiDollarSign />}
                                label="Total Stock Value"
                                value={formatMoney(item.stock_value)}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
              {/* Payment */}
              {price_record && (
                <section className="jdm-section">
                  <h3 className="jdm-section-title">
                    <FiDollarSign className="jdm-section-title-icon" /> Payment
                    Details
                  </h3>
                  <div className="jdm-price-card">
                    {!isAssistant && (
                      <>
                        <div className="jdm-price-row">
                          <span>Unit Price</span>
                          <span>{formatMoney(price_record.unit_price)}</span>
                        </div>
                        <div className="jdm-price-row">
                          <span>Subtotal</span>
                          <span>{formatMoney(price_record.subtotal)}</span>
                        </div>
                        <div className="jdm-price-row">
                          <span>
                            VAT{" "}
                            {price_record.vat_rate != null
                              ? `(${(price_record.vat_rate * 100).toFixed(0)}%)`
                              : ""}
                          </span>
                          <span>{formatMoney(price_record.vat_amount)}</span>
                        </div>
                        <div className="jdm-price-row jdm-price-total">
                          <span>Total Amount</span>
                          <span>{formatMoney(price_record.total_amount)}</span>
                        </div>
                        <div className="jdm-divider" />
                        <div className="jdm-price-row jdm-price-paid">
                          <span>Paid Amount</span>
                          <span>{formatMoney(price_record.paid_amount)}</span>
                        </div>
                        <div className="jdm-price-row jdm-price-remaining">
                          <span>Remaining Amount</span>
                          <span>{formatMoney(price_record.remaining_amount)}</span>
                        </div>
                      </>
                    )}
                    {price_record.payment_method && (
                      <div className="jdm-price-row">
                        <span>Payment Method</span>
                        <span style={{ textTransform: "capitalize" }}>
                          {price_record.payment_method === "transfer"
                            ? "Bank Transfer"
                            : price_record.payment_method}
                        </span>
                      </div>
                    )}
                    {(price_record.payment_account_name || price_record.account_number) && (
                      <div className="jdm-price-row">
                        <span>Bank Account</span>
                        <span>
                          {price_record.payment_account_name || ""}
                          {price_record.account_number
                            ? ` (${price_record.account_number})`
                            : ""}
                        </span>
                      </div>
                    )}
                    {(price_record.payment_reference || price_record.receiver_name) && (
                      <div className="jdm-price-row">
                        <span>
                          {price_record.payment_method === "transfer"
                            ? "Account / Reference"
                            : "Receiver Name"}
                        </span>
                        <span>
                          {price_record.payment_reference || price_record.receiver_name}
                        </span>
                      </div>
                    )}
                    {price_record.expected_payment_date && (
                      <div className="jdm-price-row">
                        <span>Expected Payment Date</span>
                        <span>
                          {formatDate(price_record.expected_payment_date)}
                        </span>
                      </div>
                    )}
                    <div className="jdm-payment-status-row">
                      <StatusBadge status={price_record.payment_status} />
                    </div>
                  </div>
                </section>
              )}
              {/* Creator / meta */}
              {creator && (
                <section className="jdm-section">
                  <h3 className="jdm-section-title">
                    <FiUser className="jdm-section-title-icon" /> Created By
                  </h3>
                  <div className="jdm-grid">
                    <InfoRow
                      icon={<FiUser />}
                      label="Name"
                      value={creator.name}
                    />
                    <InfoRow
                      icon={<FiMail />}
                      label="Email"
                      value={creator.email}
                    />
                    <InfoRow
                      icon={<FiPhone />}
                      label="Phone"
                      value={creator.phone}
                    />
                    <InfoRow
                      icon={<FiTag />}
                      label="Role"
                      value={creator.role}
                    />
                  </div>
                </section>
              )}
              {/* Timestamps */}
              <section className="jdm-section">
                <h3 className="jdm-section-title">
                  <FiClock className="jdm-section-title-icon" /> Timestamps
                </h3>
                <div className="jdm-grid">
                  <InfoRow
                    icon={<FiCalendar />}
                    label="Created At"
                    value={formatDate(job.created_at)}
                  />
                  <InfoRow
                    icon={<FiCalendar />}
                    label="Updated At"
                    value={formatDate(job.updated_at)}
                  />
                </div>
              </section>
            </div>

            <div className="jdm-footer">
              <button className="jdm-btn jdm-btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default JobDetailModal;
