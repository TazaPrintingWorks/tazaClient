import { useDispatch, useSelector } from "react-redux";
import useModalLock from "@/component/lockedModal/useModalLock";
import {
  IconX,
  IconEngine,
  IconMapPin,
  IconCalendar,
  IconTool,
  IconHash,
  IconNotes,
  IconUser,
  IconEmailStamp,
  IconPhone,
} from "@tabler/icons-react";
import {
  clearViewMachine,
  selectViewMachine,
} from "@/stateManagement/slices/machine/machinesSlice";
import "./MachineViewModal.css";
import MachineStatusBadge from "../machineStatusBadge/MachineStatusBadge";
import { formatLocalizedDateTime } from "@/utils/formatLocalizedDateTime";

const Detail = ({ icon: Icon, label, value }) => (
  <div className="mv-detail-row">
    <div className="mv-detail-icon">
      <Icon size={15} stroke={2} />
    </div>
    <div className="mv-detail-content">
      <span className="mv-detail-label">{label}</span>
      <span className="mv-detail-value">{value || "—"}</span>
    </div>
  </div>
);

const MachineViewModal = () => {
  const dispatch = useDispatch();
  const machine = useSelector(selectViewMachine);
  const { lockClassName, overlayProps, containerProps } = useModalLock(Boolean(machine), { autoFocus: false });
  if (!machine) return null;

  return (
    <div className="mv-overlay" role="presentation" {...overlayProps}>
      <div
        className={`mv-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <div className="mv-header">
          <div>
            <h2 className="mv-title">{machine.machine_name}</h2>
            <span className="mv-code">{machine.machine_code}</span>
          </div>
          <button
            className="mv-close"
            onClick={() => dispatch(clearViewMachine())}
          >
            <IconX size={18} />
          </button>
        </div>

        <div className="mv-body">
          <div className="mv-status-row">
            <MachineStatusBadge status={machine.status} />
            <span className="mv-type-chip">{machine.machine_type}</span>
          </div>

          <div className="mv-details">
            <Detail
              icon={IconHash}
              label="Machine Code"
              value={machine.machine_code}
            />
            <Detail
              icon={IconEngine}
              label="Type"
              value={machine.machine_type}
            />
            <Detail
              icon={IconMapPin}
              label="Location"
              value={machine.location}
            />
            <Detail
              icon={IconCalendar}
              label="Purchase Date"
              value={formatLocalizedDateTime(machine.purchase_date)}
            />
            <Detail
              icon={IconTool}
              label="Last Service"
              value={formatLocalizedDateTime(machine.last_service)}
            />
            <Detail
              icon={IconTool}
              label="Next Service"
              value={formatLocalizedDateTime(machine.next_service)}
            />
            <Detail icon={IconNotes} label="Notes" value={machine.notes} />

            <div
              style={{
                display: "flex",
                gap: 15,
                flexWrap: "wrap",
                borderTop: "1px solid var(--border)",
                paddingTop: 20,
                marginTop: 15,
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: -8,
                  left: 16,
                  fontSize: 13,
                  background: "var(--white)",
                  padding: "0 8px",
                  color: "var(--text-muted)",
                }}
              >
                Creator
              </div>
              <Detail
                icon={IconUser}
                label="Name"
                value={machine?.creator?.name || "-"}
              />
              <Detail
                icon={IconEmailStamp}
                label="Email"
                value={machine?.creator?.email || "-"}
              />
              <Detail
                icon={IconPhone}
                label="Phone"
                value={machine?.creator?.phone || "-"}
              />
              <Detail
                icon={IconNotes}
                label="Role"
                value={machine?.creator?.role || "-"}
              />
            </div>
          </div>
        </div>

        <div className="mv-footer">
          <button
            className="mv-btn-close"
            onClick={() => dispatch(clearViewMachine())}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default MachineViewModal;
