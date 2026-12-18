import type { ReactNode } from "react";
import { LockKeyhole } from "lucide-react";

interface BlockerNoticeProps {
  reason: string;
  resolverLabel?: string;
  resolvedByText?: string;
  action?: ReactNode;
}

/** Explains why a workflow step is blocked and which role resolves it. */
export function BlockerNotice({ reason, resolverLabel, resolvedByText, action }: BlockerNoticeProps) {
  return (
    <div className="ui-blocker-notice" role="status">
      <LockKeyhole size={16} aria-hidden="true" />
      <div style={{ flex: 1 }}>
        <strong>{reason}</strong>
        {resolvedByText && (
          <small>
            {resolverLabel ? `${resolverLabel}: ` : ""}
            {resolvedByText}
          </small>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
