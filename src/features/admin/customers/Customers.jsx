/* eslint-disable react-hooks/set-state-in-effect */
// Customers.jsx
//
// TEAM NOTE (me): renamed every class here off the old customer-page-figma/
// customer-stat-row-five naming onto the exact classes Users.jsx uses
// (page-header, stats-row, table-card, breadcrumb, etc). Same CSS file
// drives both pages now instead of two separate near-duplicates that drift
// apart every time one of us tweaks spacing on just one page.
//
// Add Customer and Deactivate/Restore now go through modals
// (CustomerFormModal / CustomerConfirmModal) instead of routing away or
// using window.confirm() — same pattern as UserFormModal/MachineDeleteModal.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import useAuth from "../../../hooks/useAuth";
import {
  IconUsersGroup,
  IconUserCheck,
  IconUserExclamation,
  IconUserOff,
  IconPlus,
  IconHome,
  IconChevronRight,
  IconEye,
  IconEdit,
  IconTrash,
  IconRotateClockwise,
  IconBan,
} from "@tabler/icons-react";
import customerService from "../../../services/customerService";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import Tooltip from "../../../component/tooltip/Tooltip";
import ConfirmDangerModal from "../../../component/confirmDangerModal/ConfirmDangerModal";
import {
  CUSTOMER_SOURCE_OPTIONS,
  CUSTOMER_STATUS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  filterCustomers,
  formatCurrency,
  getCustomerId,
  getCustomerNumber,
  getCustomerStats,
  getCustomerType,
  getFullName,
  getReferralDisplay,
  getReferralTooltip,
  getOutstandingBalance,
  getPhone,
  getStatusLabel,
  getSubCity,
  getTotalJobs,
  getTotalRevenue,
  isCustomerActive,
  prettifyText,
  toList,
} from "./customerUiHelpers";
import "./Customers.css";
import CustomerFormModal from "./CustomerFormModal";
import CustomerConfirmModal from "./CustomerConfirmModal";
import MachineStatCard from "../machines/table/machineStatCard/MachineStatCard";
import { formatCompactNumber } from "../../../utils/formatCompactNumber";
import Loader from "../../../component/Loader/Loader";
import useInitialPageLoader from "../../../hooks/useInitialPageLoader";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

const DEFAULT_FILTERS = {
  name: "",
  phone: "",
  customerType: "",
  referralSource: "",
  subCity: "",
  status: "",
};

function ActionIcon({ title, onClick, className = "", children }) {
  return (
    <Tooltip content={title} position="top">
      <button
        type="button"
        className={`row-action-btn ${className}`}
        aria-label={title}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function getVisiblePages(totalPages, currentPage) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  return Array.from({ length: 5 }, (_, index) => start + index);
}

export default function Customers() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const isAssistant = String(role || "").toLowerCase() === "assistant";
  const { showToast } = useToast();
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [loading, setLoading] = useState(false);
  const pagePreloading = useInitialPageLoader();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null); // { action, id, customerName }
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const response = await customerService.getCustomers({
        include_inactive: true,
        limit: 100,
      });
      setCustomers(toList(response));
    } catch (error) {
      console.error(error);
      showToast(
        "error",
        getApiErrorMessage(error, "Failed to load customers."),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => getCustomerStats(customers), [customers]);
  const filteredCustomers = useMemo(
    () => filterCustomers(customers, filters),
    [customers, filters],
  );
  const totalPages = Math.max(
    Math.ceil(filteredCustomers.length / rowsPerPage),
    1,
  );
  const pageStartIndex = filteredCustomers.length
    ? (currentPage - 1) * rowsPerPage
    : 0;
  const pageEndIndex = Math.min(
    currentPage * rowsPerPage,
    filteredCustomers.length,
  );
  const paginatedCustomers = filteredCustomers.slice(
    pageStartIndex,
    pageEndIndex,
  );
  const visiblePages = getVisiblePages(totalPages, currentPage);

  useEffect(() => {
    setCurrentPage((previous) => Math.min(previous, totalPages));
  }, [totalPages]);

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "customerType" ? { referralSource: "" } : {}),
    }));
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setCurrentPage(1);
  };

  const goToPage = (page) =>
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));

  const handleRowsPerPageChange = (event) => {
    setRowsPerPage(Number(event.target.value));
    setCurrentPage(1);
  };

  // Both of these just open the confirm modal now — the actual API call
  // happens in handleConfirm below once the person confirms.
  const requestDeactivate = (customer) => {
    setConfirmTarget({
      action: "deactivate",
      id: getCustomerId(customer),
      customerName: getFullName(customer),
    });
  };

  const requestRestore = (customer) => {
    setConfirmTarget({
      action: "restore",
      id: getCustomerId(customer),
      customerName: getFullName(customer),
    });
  };

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const requestDelete = (customer) => {
    setDeleteError("");
    setDeleteTarget({
      id: getCustomerId(customer),
      customerName: getFullName(customer),
      customerNumber: getCustomerNumber(customer),
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      await customerService.deleteCustomer(deleteTarget.id);
      showToast("success", `Customer "${deleteTarget.customerName}" deleted permanently.`);
      setDeleteTarget(null);
      await loadCustomers();
    } catch (error) {
      const msg = getApiErrorMessage(error, "Could not delete customer.");
      setDeleteError(msg);
      showToast("error", msg);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirmTarget) return;
    setConfirmLoading(true);
    try {
      if (confirmTarget.action === "deactivate") {
        await customerService.deactivateCustomer(confirmTarget.id);
        showToast("success", "Customer deactivated successfully.");
      } else {
        if (typeof customerService.restoreCustomer === "function") {
          await customerService.restoreCustomer(confirmTarget.id);
        } else {
          await customerService.updateCustomer(confirmTarget.id, {
            is_active: true,
            status: "active",
          });
        }
        showToast("success", "Customer restored successfully.");
      }
      await loadCustomers();
      setConfirmTarget(null);
    } catch (error) {
      console.error(error);
      showToast("error", getApiErrorMessage(error, "Action failed."));
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <div className="users-page page-loader-host">
      {(pagePreloading || loading) && <Loader />}
      {/* ── Header — same markup shape as Users.jsx's page-header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Customer</h1>
          <nav className="breadcrumb">
            <IconHome size={14} />
            <span
              role="button"
              tabIndex={0}
              style={{ cursor: "pointer" }}
              onClick={() => navigate("/dashboard")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") navigate("/dashboard");
              }}
            >
              Home
            </span>
            <IconChevronRight size={13} />
            <span className="bc-current">Customer</span>
          </nav>
        </div>
        <button
          type="button"
          className="btn-add-user"
          onClick={() => setIsAddOpen(true)}
        >
          <IconPlus size={16} stroke={2.5} />
          Add New Customer
        </button>
      </div>

      {/* Customer stats use the same Machine-style card UI, with labels only. */}
      <div className="stats-row">
        <MachineStatCard
          icon={IconUsersGroup}
          count={formatCompactNumber(stats.totalCustomers)}
          sublabel="Total Customers"
          color="var(--brand-indigo)"
          active={!filters.customerType && !filters.status}
          onClick={() => {
            setFilters((prev) => ({ ...prev, customerType: "", status: "" }));
            setCurrentPage(1);
          }}
        />
        <MachineStatCard
          icon={IconUserCheck}
          count={formatCompactNumber(stats.advertCustomers)}
          sublabel="Advert Customers"
          color="var(--success)"
          active={filters.customerType === "advert" && !filters.status}
          onClick={() => {
            setFilters((prev) => ({ ...prev, customerType: "advert", status: "" }));
            setCurrentPage(1);
          }}
        />
        <MachineStatCard
          icon={IconUserExclamation}
          count={formatCompactNumber(stats.directCustomers)}
          sublabel="Direct Customers"
          color="#f59e0b"
          active={filters.customerType === "direct" && !filters.status}
          onClick={() => {
            setFilters((prev) => ({ ...prev, customerType: "direct", status: "" }));
            setCurrentPage(1);
          }}
        />
        <MachineStatCard
          icon={IconUserOff}
          count={formatCompactNumber(stats.inactiveCustomers)}
          sublabel="Inactive Customers"
          color="var(--error)"
          active={filters.status === "inactive"}
          onClick={() => {
            setFilters((prev) => ({ ...prev, customerType: "", status: "inactive" }));
            setCurrentPage(1);
          }}
        />
      </div>

      {/* ── Table card — same wrapper Users.jsx/Machines.jsx use ── */}
      <div className="table-card">
        <div className="table-filters">
          <input
            type="search"
            name="name"
            value={filters.name}
            onChange={handleFilterChange}
            placeholder="Search by name"
          />
          <input
            type="search"
            name="phone"
            value={filters.phone}
            onChange={handleFilterChange}
            placeholder="Search by phone"
          />
          <select
            name="customerType"
            value={filters.customerType}
            onChange={handleFilterChange}
          >
            {CUSTOMER_TYPE_OPTIONS.map((option) => (
              <option key={option.value || "all-type"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {filters.customerType === "advert" ? (
            <input
              type="search"
              name="referralSource"
              value={filters.referralSource}
              onChange={handleFilterChange}
              placeholder="Search by advert company"
            />
          ) : (
            <select
              name="referralSource"
              value={filters.referralSource}
              onChange={handleFilterChange}
            >
              {CUSTOMER_SOURCE_OPTIONS.map((option) => (
                <option key={option.value || "all-source"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
          <input
            type="search"
            name="subCity"
            value={filters.subCity}
            onChange={handleFilterChange}
            placeholder="Filter by sub-city"
          />
          <select
            name="status"
            value={filters.status}
            onChange={handleFilterChange}
          >
            {CUSTOMER_STATUS_OPTIONS.map((option) => (
              <option key={option.value || "all-status"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button type="button" onClick={clearFilters}>
            Clear
          </button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Customer No.</th>
                <th>Full Name</th>
                <th>Phone</th>
                <th>Type</th>
                <th>Referral / Source</th>
                <th>Sub-city</th>
                {!isAssistant && <th>Total Jobs</th>}
                {!isAssistant && <th>Total Revenue</th>}
                {!isAssistant && <th>Outstanding</th>}
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={isAssistant ? 8 : 11} className="empty-row">
                    Loading customers...
                  </td>
                </tr>
              )}

              {!loading &&
                paginatedCustomers.map((customer, index) => {
                  const id = getCustomerId(customer);
                  const type = getCustomerType(customer);
                  const referralDisplay = getReferralDisplay(customer);
                  const referralTooltip = getReferralTooltip(customer);
                  const active = isCustomerActive(customer);

                  return (
                    <tr key={id || getCustomerNumber(customer) || index}>
                      <td title={getCustomerNumber(customer)}>
                        {getCustomerNumber(customer)}
                      </td>
                      <td title={getFullName(customer)}>
                        {getFullName(customer)}
                      </td>
                      <td title={getPhone(customer)}>{getPhone(customer)}</td>
                      <td>
                        <span className={`badge badge-${type}`}>
                          {prettifyText(type)}
                        </span>
                      </td>
                      <td title={referralTooltip}>{referralDisplay}</td>
                      <td title={getSubCity(customer)}>
                        {getSubCity(customer)}
                      </td>
                      {!isAssistant && <td>{getTotalJobs(customer)}</td>}
                      {!isAssistant && (
                        <td title={formatCurrency(getTotalRevenue(customer))}>
                          {formatCurrency(getTotalRevenue(customer))}
                        </td>
                      )}
                      {!isAssistant && (
                        <td
                          title={formatCurrency(getOutstandingBalance(customer))}
                        >
                          {formatCurrency(getOutstandingBalance(customer))}
                        </td>
                      )}
                      <td>
                        <span
                          className={`badge ${active ? "badge-active" : "badge-inactive"}`}
                        >
                          {getStatusLabel(customer)}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <ActionIcon
                            title="View Customer"
                            onClick={() => navigate(`/customers/${id}`)}
                          >
                            <IconEye size={15} />
                          </ActionIcon>
                          <ActionIcon
                            title="Edit Customer"
                            onClick={() => navigate(`/customers/${id}/edit`)}
                          >
                            <IconEdit size={15} />
                          </ActionIcon>
                          {active ? (
                            <ActionIcon
                              title="Deactivate Customer"
                              onClick={() => requestDeactivate(customer)}
                            >
                              <IconBan size={15} />
                            </ActionIcon>
                          ) : (
                            <ActionIcon
                              title="Restore Customer"
                              onClick={() => requestRestore(customer)}
                            >
                              <IconRotateClockwise size={15} />
                            </ActionIcon>
                          )}
                          <ActionIcon
                            title="Delete Customer Permanently"
                            className="row-action-btn--danger"
                            onClick={() => requestDelete(customer)}
                          >
                            <IconTrash size={15} />
                          </ActionIcon>
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {!loading && filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={isAssistant ? 8 : 11} className="empty-row">
                    No customers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="table-pagination">
          <span className="pagination-info">
            Showing {filteredCustomers.length ? pageStartIndex + 1 : 0} to{" "}
            {pageEndIndex} of {filteredCustomers.length} entries
          </span>

          <div className="pagination-controls">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
            >
              ‹
            </button>
            {visiblePages.map((pageNumber) => (
              <button
                type="button"
                key={pageNumber}
                className={pageNumber === currentPage ? "active" : ""}
                onClick={() => goToPage(pageNumber)}
              >
                {pageNumber}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => goToPage(currentPage + 1)}
            >
              ›
            </button>
          </div>

          <div className="pagination-page-size">
            <select
              value={rowsPerPage}
              onChange={handleRowsPerPageChange}
              aria-label="Rows per page"
            >
              {PAGE_SIZE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option} / page
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <CustomerFormModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onCreated={loadCustomers}
      />
      <CustomerConfirmModal
        target={confirmTarget}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleConfirm}
        loading={confirmLoading}
      />
      <ConfirmDangerModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Customer Permanently"
        targetLabel={
          deleteTarget
            ? `${deleteTarget.customerName} (${deleteTarget.customerNumber})`
            : ""
        }
        warningText="Deleting a customer removes their record permanently. Customers with existing job orders cannot be deleted and should be deactivated instead."
        impactItems={[
          "Customer profile and contact information will be permanently removed.",
          "Historical job orders block deletion to protect financial integrity.",
        ]}
        requireAcknowledge
        acknowledgeText="I understand this permanently deletes the customer record."
        loading={deleteLoading}
        errorMessage={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError("");
        }}
      />
    </div>
  );
}
