import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  IconEdit,
  IconEye,
  IconInfoCircle,
  IconTrash,
} from "@tabler/icons-react";

import { useToast } from "../../../hooks/useToast";
import customerService from "../../../stateManagement/customers/customerService";
import {
  getApiErrorMessage,
  notifyError,
  notifySuccess,
} from "./customerToast";

import "./CustomerActions.css";

/**
 * Customer row action buttons.
 *
 * Review fixes:
 * - Uses axiosInstance through customerService; no direct axios.patch().
 * - Uses endpoint constants through the service.
 * - No window.location.reload(); parent state is updated through onDeactivate().
 * - Deactivate is a soft-delete action, not a separate route.
 */
export default function CustomerActions({
  customer,
  customerId,
  onViewToggle,
  onDeactivate,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deactivating, setDeactivating] = useState(false);

  const resolvedCustomerId = customer?.id || customerId;

  const handleOpenProfile = () => {
    if (resolvedCustomerId) {
      navigate(`/customers/${resolvedCustomerId}`);
    }
  };

  const handleEdit = () => {
    if (resolvedCustomerId) {
      navigate(`/customers/${resolvedCustomerId}/edit`);
    }
  };

  const handleDeactivate = async () => {
    if (!resolvedCustomerId) {
      notifyError(toast, "Customer ID is required");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to deactivate this customer?",
    );

    if (!confirmed) return;

    try {
      setDeactivating(true);
      await customerService.deactivateCustomer(resolvedCustomerId);

      notifySuccess(toast, "Customer deactivated successfully");

      if (onDeactivate) {
        onDeactivate(resolvedCustomerId);
      }
    } catch (error) {
      console.error(error);
      notifyError(
        toast,
        getApiErrorMessage(error, "Failed to deactivate customer"),
      );
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="customer-actions" aria-label="Customer actions">
      <button
        type="button"
        className="customer-actions-btn customer-actions-btn-muted"
        onClick={onViewToggle}
        title="Quick View"
      >
        <IconInfoCircle size={17} />
      </button>

      <button
        type="button"
        className="customer-actions-btn customer-actions-btn-view"
        onClick={handleOpenProfile}
        title="Open Profile"
      >
        <IconEye size={17} />
      </button>

      <button
        type="button"
        className="customer-actions-btn customer-actions-btn-edit"
        onClick={handleEdit}
        title="Edit Customer"
      >
        <IconEdit size={17} />
      </button>

      <button
        type="button"
        className="customer-actions-btn customer-actions-btn-danger"
        onClick={handleDeactivate}
        disabled={deactivating || customer?.is_active === false}
        title="Deactivate Customer"
      >
        <IconTrash size={17} />
      </button>
    </div>
  );
}
