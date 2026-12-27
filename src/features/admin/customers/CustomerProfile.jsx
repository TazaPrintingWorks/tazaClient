/* eslint-disable react-hooks/set-state-in-effect */
// CustomerProfile.jsx
//
// TEAM NOTE (me): rebuilt the header to match the page-header pattern every
// other page uses (title+breadcrumb left, action button right) instead of
// its own one-off customer-profile-title/customer-breadcrumb layout — Back
// button now sits where Add New Customer sits on the list page, not
// floating above the title. Loading state now uses the shared Loader
// component (same one Machines.jsx uses) instead of plain text so it
// doesn't look like a different app mid-navigation.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import useAuth from "../../../hooks/useAuth";
import {
  IconArrowLeft,
  IconEdit,
  IconHome,
  IconChevronRight,
} from "@tabler/icons-react";
import customerService from "../../../services/customerService";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import Loader from "@/component/Loader/Loader";
import {
  formatCurrency,
  formatDateOnly,
  getAddressNote,
  getAdvertCompanyName,
  getCreatedAt,
  getCreatedBy,
  getCustomerId,
  getCustomerNumber,
  getCustomerSince,
  getCustomerSource,
  getCustomerType,
  getEmail,
  getFullName,
  getKebele,
  getLastJob,
  getOutstandingBalance,
  getPaidAmount,
  getPhone,
  getReferrerName,
  getStatusLabel,
  getSubCity,
  getTotalJobs,
  getTotalRevenue,
  getWoreda,
  isCustomerActive,
  prettifyText,
  toList,
} from "./customerUiHelpers";
import CustomerConfirmModal from "./CustomerConfirmModal";
import "./CustomerFormDesign.css";
import "./CustomerProfile.css";

export default function CustomerProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { role } = useAuth();
  const isAssistant = String(role || "").toLowerCase() === "assistant";
  const { showToast } = useToast();
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadCustomer = async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      const response = await customerService.getCustomerById(id);
      setCustomer(response?.data ?? response);
    } catch (error) {
      try {
        const listResponse = await customerService.getCustomers({
          include_inactive: true,
          limit: 100,
        });
        const found = toList(listResponse).find(
          (item) =>
            getCustomerId(item) === id || getCustomerNumber(item) === id,
        );
        if (found) {
          setCustomer(found);
          return;
        }
      } catch (fallbackError) {
        console.error(fallbackError);
      }

      console.error(error);
      setErrorMessage(
        error?.response?.data?.detail ||
          error?.response?.data?.message ||
          "Failed to load customer profile.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const requestDeactivate = () => {
    setConfirmTarget({
      action: "deactivate",
      id: getCustomerId(customer) ?? id,
      customerName: getFullName(customer),
    });
  };

  const requestRestore = () => {
    setConfirmTarget({
      action: "restore",
      id: getCustomerId(customer) ?? id,
      customerName: getFullName(customer),
    });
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
      await loadCustomer();
      setConfirmTarget(null);
    } catch (error) {
      console.error(error);
      showToast(
        "error",
        getApiErrorMessage(
          error,
          confirmTarget.action === "restore"
            ? "Restore needs backend support. Customer record was not hard deleted."
            : "Failed to deactivate customer.",
        ),
      );
    } finally {
      setConfirmLoading(false);
    }
  };

  // Header (title/breadcrumb + Back button) renders even during loading/error
  // states, same as every other page keeps its page-header visible while
  // the table/content underneath loads.
  const header = (
    <div className="page-header">
      <div>
        <h1 className="page-title">Customer Profile</h1>
        <nav className="breadcrumb">
          <IconHome size={14} />
          <span>Home</span>
          <IconChevronRight size={13} />
          <span
            style={{ cursor: "pointer", color: "var(--brand-indigo)" }}
            onClick={() => navigate("/customers")}
          >
            Customer
          </span>
          <IconChevronRight size={13} />
          <span className="bc-current">Profile</span>
        </nav>
      </div>
      <button
        type="button"
        className="btn-add-user"
        onClick={() => navigate("/customers")}
      >
        <IconArrowLeft size={16} stroke={2.5} />
        Back to Customers
      </button>
    </div>
  );

  if (loading) {
    return (
      <main className="users-page">
        {header}
        <Loader />
      </main>
    );
  }

  if (errorMessage) {
    return (
      <main className="users-page">
        {header}
        <div className="customer-form-error">{errorMessage}</div>
      </main>
    );
  }

  if (!customer) {
    return (
      <main className="users-page">
        {header}
        <div className="customer-form-error">Customer not found.</div>
      </main>
    );
  }

  const customerId = getCustomerId(customer) ?? id;
  const active = isCustomerActive(customer);

  return (
    <main className="users-page">
      {header}

      <section className="customer-profile-summary-card">
        <div className="customer-profile-avatar">👥</div>

        <div className="customer-profile-main">
          <h2>{getFullName(customer)}</h2>
          <p>☎ {getPhone(customer)}</p>
          <p>✉ {getEmail(customer)}</p>
          <p>
            ⌖ {getSubCity(customer)}, {getWoreda(customer)}
          </p>
        </div>

        <div className="details-card">
          <table>
            <tbody>
              <tr>
                <td>Region</td>
                <td>{customer.region || "N/A"}</td>
              </tr>
              <tr>
                <td>City</td>
                <td>{customer.city || "N/A"}</td>
              </tr>
              <tr>
                <td>Sub-City</td>
                <td>{customer.sub_city || "N/A"}</td>
              </tr>
              <tr>
                <td>Woreda</td>
                <td>{customer.woreda || "N/A"}</td>
              </tr>
              <tr>
                <td>Kebele</td>
                <td>{customer.kebele || "N/A"}</td>
              </tr>
              <tr>
                <td>Address Note</td>
                <td>{customer.address_note || "N/A"}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="customer-profile-actions">
          <button
            type="button"
            onClick={() => navigate(`/customers/${customerId}/edit`)}
          >
            <IconEdit size={14} style={{ marginRight: 6 }} />
            Edit
          </button>
          {active ? (
            <button type="button" onClick={requestDeactivate}>
              Deactivate
            </button>
          ) : (
            <button type="button" className="primary" onClick={requestRestore}>
              Restore
            </button>
          )}
        </div>
      </section>

      <section className="customer-profile-kpi-row">
        {!isAssistant && (
          <>
            <article className="customer-profile-kpi green">
              <span>Total Revenue</span>
              <strong>{formatCurrency(getTotalRevenue(customer))}</strong>
              <small>All Time</small>
            </article>
            <article className="customer-profile-kpi">
              <span>Total Jobs</span>
              <strong>{getTotalJobs(customer)}</strong>
              <small>All Time</small>
            </article>
            <article className="customer-profile-kpi green">
              <span>Paid</span>
              <strong>{formatCurrency(getPaidAmount(customer))}</strong>
              <small>All Time</small>
            </article>
            <article className="customer-profile-kpi red">
              <span>Outstanding</span>
              <strong>{formatCurrency(getOutstandingBalance(customer))}</strong>
              <small>All Time</small>
            </article>
          </>
        )}
        <article className="customer-profile-kpi">
          <span>Last Job</span>
          <strong>{getLastJob(customer)}</strong>
          <small>Customer job history</small>
        </article>
        <article className="customer-profile-kpi">
          <span>Customer Since</span>
          <strong>{formatDateOnly(getCustomerSince(customer))}</strong>
          <small>Customer age</small>
        </article>
      </section>

      <section className="customer-profile-tabs">
        <span>Overview</span>
        <span>Jobs</span>
        <span>Payment</span>
        <span>Location Analysis</span>
        <span>Referral / Source</span>
      </section>

      <section className="customer-profile-detail-grid">
        <div className="customer-profile-detail-table">
          <p>
            <span>Customer Number</span>
            <strong>{getCustomerNumber(customer)}</strong>
          </p>
          <p>
            <span>Full Name</span>
            <strong>{getFullName(customer)}</strong>
          </p>
          <p>
            <span>Phone</span>
            <strong>{getPhone(customer)}</strong>
          </p>
          <p>
            <span>Email</span>
            <strong>{getEmail(customer)}</strong>
          </p>
          <p>
            <span>Customer Type</span>
            <strong>{prettifyText(getCustomerType(customer))}</strong>
          </p>
          <p>
            <span>Referral Source</span>
            <strong>{prettifyText(getCustomerSource(customer))}</strong>
          </p>
          <p>
            <span>Referrer Name</span>
            <strong>{getReferrerName(customer)}</strong>
          </p>
          <p>
            <span>Advert Company Name</span>
            <strong>{getAdvertCompanyName(customer)}</strong>
          </p>
          <p>
            <span>Status</span>
            <strong>{getStatusLabel(customer)}</strong>
          </p>
        </div>

        <div className="customer-profile-detail-table">
          <p>
            <span>Sub-City</span>
            <strong>{getSubCity(customer)}</strong>
          </p>
          <p>
            <span>Woreda</span>
            <strong>{getWoreda(customer)}</strong>
          </p>
          <p>
            <span>Kebele</span>
            <strong>{getKebele(customer)}</strong>
          </p>
          <p>
            <span>Address Note</span>
            <strong>{getAddressNote(customer)}</strong>
          </p>
          <p>
            <span>Created At</span>
            <strong>{formatDateOnly(getCreatedAt(customer))}</strong>
          </p>
          <p>
            <span>Created By</span>
            <strong>{getCreatedBy(customer)}</strong>
          </p>
        </div>
      </section>

      <CustomerConfirmModal
        target={confirmTarget}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleConfirm}
        loading={confirmLoading}
      />
    </main>
  );
}
