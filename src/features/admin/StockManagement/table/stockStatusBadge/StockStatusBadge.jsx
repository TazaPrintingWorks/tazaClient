import { deriveItemStatus, getStatusLabel } from "../../stockUiHelpers";
import "./StockStatusBadge.css";

// NOTE: I couldn't see MachineStatusBadge.jsx's source in what was shared
// with me (only its import/usage in MachinesTable.jsx and
// MachineViewModal.jsx), so this is re-implemented to the same visual
// spec (pill badge, color per status) rather than a literal copy. If the
// original component is more generic (accepts a plain `status` string),
// swap this out for it directly — just pass `deriveItemStatus(item)` as
// the prop instead of the whole item.
const StockStatusBadge = ({ item }) => {
  const status = deriveItemStatus(item);
  return (
    <span className={`stk-status-badge stk-status-badge--${status}`}>
      {getStatusLabel(status)}
    </span>
  );
};

export default StockStatusBadge;
