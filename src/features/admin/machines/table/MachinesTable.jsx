import { useDispatch, useSelector } from "react-redux";
import { IconEye, IconEdit, IconTrash } from "@tabler/icons-react";
import {
  openEditForm,
  setDeleteTarget,
  setViewMachine,
  selectMachinesData,
} from "@/stateManagement/slices/machine/machinesSlice";
import MachineStatusBadge from "./machineStatusBadge/MachineStatusBadge";
import { formatLocalizedDateTime } from "@/utils/formatLocalizedDateTime";
import "./MachinesTable.css";

const COLS = [
  "Machine Code",
  "Machine Name",
  "Machine type",
  "Location",
  "Status",
  "Last Service",
  "Next Service",
  "Notes",
  "Action",
];

const NoteCell = ({ note }) => {
  if (!note) return <span className="mach-td-muted">—</span>;
  return (
    <div className="mach-note-cell">
      <span className="mach-note-text">{note}</span>
      <div className="mach-note-tooltip">{note}</div>
    </div>
  );
};

const MachinesTable = () => {
  const dispatch = useDispatch();
  const machines = useSelector(selectMachinesData);

  return (
    <div className="mach-scroll-wrapper">
      <table className="mach-table">
        <thead>
          <tr className="mach-header-row">
            {COLS.map((c) => (
              <th key={c} className="mach-th">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {machines.length === 0 ? (
            <tr>
              <td className="mach-empty" colSpan={COLS.length}>
                No machines found.
              </td>
            </tr>
          ) : (
            machines.map((m) => (
              <tr
                key={m.id}
                className="mach-row"
                style={{
                  backgroundColor: m.soft_deleted
                    ? "var(--error-trans)"
                    : undefined,
                }}
              >
                <td className="mach-td mach-td-code">{m.machine_code}</td>
                <td className="mach-td mach-td-name">{m.machine_name}</td>
                <td className="mach-td">{m.machine_type}</td>
                <td className="mach-td">{m.location}</td>
                <td className="mach-td">
                  <MachineStatusBadge status={m.status?.toLowerCase()} />
                </td>
                <td className="mach-td mach-td-muted">
                  {formatLocalizedDateTime(m.last_service)}
                </td>
                <td className="mach-td mach-td-muted">
                  {formatLocalizedDateTime(m.next_service)}
                </td>
                <td className="mach-td">
                  <NoteCell note={m.notes} />
                </td>
                <td className="mach-td mach-action-cell">
                  <button
                    className="mach-action-btn mach-action-view"
                    title="View"
                    onClick={() => dispatch(setViewMachine(m))}
                  >
                    <IconEye size={15} stroke={2} />
                  </button>

                  {!m.soft_deleted && (
                    <button
                      className="mach-action-btn mach-action-edit"
                      title="Edit"
                      onClick={() => dispatch(openEditForm(m))}
                    >
                      <IconEdit size={15} stroke={2} />
                    </button>
                  )}
                  {!m.soft_deleted && (
                    <button
                      className="mach-action-btn mach-action-delete"
                      title="Delete"
                      onClick={() => dispatch(setDeleteTarget(m))}
                    >
                      <IconTrash size={15} stroke={2} />
                    </button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default MachinesTable;
