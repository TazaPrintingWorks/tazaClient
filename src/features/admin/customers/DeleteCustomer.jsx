import { useState } from "react";

import { useToast } from "../../../hooks/useToast";
import customerService from "../../../stateManagement/customers/customerService";
import {
  getApiErrorMessage,
  notifyError,
  notifySuccess,
} from "./customerToast";

import "./DeleteCustomer.css";

/**
 * DeleteCustomer is kept as a reusable soft-delete modal component.
 *
 * Review fix:
 * - This component is not used as a route anymore.
 * - It performs backend deactivate/soft-delete and not a hard delete.
 * - It uses custom toast and state callbacks instead of alert()/reload().
 */
export default function DeleteCustomer({
  customerId,
  customerName,
  onCancel,
  onSuccess,
}) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  const handleDeactivate = async () => {
    if (!customerId) {
      notifyError(toast, "Customer ID is required");
      return;
    }

    try {
      setLoading(true);
      await customerService.deactivateCustomer(customerId);
      notifySuccess(toast, "Customer deactivated successfully");

      if (onSuccess) {
        onSuccess(customerId);
      }
    } catch (error) {
      console.error(error);
      notifyError(
        toast,
        getApiErrorMessage(error, "Failed to deactivate customer"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="delete-customer-modal" role="dialog" aria-modal="true">
      <div className="delete-customer-card">
        <h2>Deactivate Customer</h2>
        <p>
          Are you sure you want to deactivate{" "}
          <strong>{customerName || "this customer"}</strong>? This keeps the
          customer history but hides the customer from active lists.
        </p>

        <div className="delete-customer-actions">
          <button
            type="button"
            className="delete-customer-cancel-btn"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            type="button"
            className="delete-customer-danger-btn"
            onClick={handleDeactivate}
            disabled={loading}
          >
            {loading ? "Deactivating..." : "Deactivate Customer"}
          </button>
        </div>
      </div>
    </div>
  );
}
