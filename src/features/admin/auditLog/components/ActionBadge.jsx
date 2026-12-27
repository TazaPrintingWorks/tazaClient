import {
  FiLogIn,
  FiLogOut,
  FiPlusCircle,
  FiEdit2,
  FiTrash2,
  FiUserPlus,
  FiAlertCircle,
  FiActivity,
} from "react-icons/fi";
import { humanizeAction } from "../utils/formatters";

// Maps an action (or action prefix) to a visual tone + icon.
// Falls back to a neutral "info" tone for anything unrecognized.
function resolveTone(action = "") {
  const upper = action.toUpperCase();

  if (upper.includes("FAILED")) {
    return { tone: "error", Icon: FiAlertCircle };
  }
  if (upper === "LOGIN_SUCCESS" || upper === "LOGIN") {
    return { tone: "success", Icon: FiLogIn };
  }
  if (upper === "LOGOUT") {
    return { tone: "muted", Icon: FiLogOut };
  }
  if (upper === "REGISTER") {
    return { tone: "violet", Icon: FiUserPlus };
  }
  if (upper.startsWith("CREATE")) {
    return { tone: "success", Icon: FiPlusCircle };
  }
  if (upper.startsWith("UPDATE")) {
    return { tone: "indigo", Icon: FiEdit2 };
  }
  if (upper.startsWith("DELETE")) {
    return { tone: "error", Icon: FiTrash2 };
  }
  return { tone: "neutral", Icon: FiActivity };
}

export default function ActionBadge({ action }) {
  const { tone, Icon } = resolveTone(action);

  return (
    <span className={`al-badge al-badge--${tone}`}>
      <Icon className="al-badge__icon" aria-hidden="true" />
      {humanizeAction(action)}
    </span>
  );
}
