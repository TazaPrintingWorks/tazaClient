import axiosInstance from "@/api/axiosInstance";
import useModalLock from "@/component/lockedModal/useModalLock";
import ENDPOINTS from "@/constants/endpoints";
import { useToast } from "@/hooks/useToast";
import { deleteJob } from "@/stateManagement/jobs/jobsSlice";
import { IconAlertTriangle, IconTrash, IconX } from "@tabler/icons-react";
import { useDispatch } from "react-redux";
import "./DeleteOrderedJobs.css";
import { useState } from "react";

export default function DeleteOrderedJobs({ item }) {
  const dispatch = useDispatch();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();
  const { lockClassName, overlayProps, containerProps } = useModalLock(open, { autoFocus: false });

  const handleConfirm = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.delete(
        ENDPOINTS.JOBS.DELETE(item.id),
      );
      if (response.data) {
        dispatch(deleteJob(item.id));
        showToast("success", "Job deleted successfully");
        setOpen(false);
      } else throw Error("Error happend");
    } catch (err) {
      showToast("error", err.response?.data || "Something went wrong!");
    } finally {
      setLoading(false);
    }
  };
  return (
    <>
      {open && (
        <div className="doj-overlay" role="presentation" {...overlayProps}>
          <div
            className={`doj-container ${lockClassName}`.trim()}
            role="dialog"
            aria-modal="true"
            {...containerProps}
          >
            <button className="doj-x" onClick={() => setOpen(false)}>
              <IconX size={16} />
            </button>
            <div className="doj-icon-wrap">
              <IconAlertTriangle size={28} stroke={1.8} />
            </div>
            <h3 className="doj-title">Delete Job</h3>
            <p className="doj-desc">
              Are you sure you want to delete a job? This action cannot be
              undone.
            </p>
            <div className="doj-actions">
              <button
                disabled={loading}
                className="doj-btn-cancel"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>

              <button
                disabled={loading}
                className="doj-btn-delete"
                onClick={handleConfirm}
              >
                {loading ? "Deleting" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
      <button
        type="button"
        className="job-action-btn job-action-delete"
        title="Delete"
        disabled={loading}
        onClick={() => setOpen(true)}
      >
        <IconTrash size={15} stroke={2} />
      </button>
    </>
  );
}
