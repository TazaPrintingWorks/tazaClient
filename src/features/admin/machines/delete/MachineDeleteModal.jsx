import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconX } from "@tabler/icons-react";
import useModalLock from "@/component/lockedModal/useModalLock";

import "./MachineDeleteModal.css";

import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import {
  clearDeleteTarget,
  deleteMachine,
} from "@/stateManagement/slices/machine/machinesSlice";
import { useState } from "react";

const MachineDeleteModal = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const target = useSelector((s) => s.machines.deleteTarget);
  const { lockClassName, overlayProps, containerProps } = useModalLock(Boolean(target), { autoFocus: false });
  if (!target) return null;

  const handleConfirm = () => {
    setLoading(true);
    axiosInstance
      .delete(ENDPOINTS.MACHINES.DELETE(target.id))
      .then(() => {
        dispatch(deleteMachine({ id: target.id }));
        dispatch(clearDeleteTarget());
      })
      .finally(() => {
        setLoading(false);
      });
  };

  return (
    <div className="md-overlay" role="presentation" {...overlayProps}>
      <div
        className={`md-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <button className="md-x" onClick={() => dispatch(clearDeleteTarget())}>
          <IconX size={16} />
        </button>
        <div className="md-icon-wrap">
          <IconAlertTriangle size={28} stroke={1.8} />
        </div>
        <h3 className="md-title">Delete Machine</h3>
        <p className="md-desc">
          Are you sure you want to delete <strong>{target.machine_name}</strong>{" "}
          ({target.machine_code})? This action cannot be undone.
        </p>
        <div className="md-actions">
          <button
            className="md-btn-cancel"
            onClick={() => dispatch(clearDeleteTarget())}
          >
            Cancel
          </button>
          <button className="md-btn-delete" onClick={handleConfirm}>
            {loading ? "Deleting" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MachineDeleteModal;
