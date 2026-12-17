import { LockKeyhole } from "lucide-react";

interface BlockerNoticeProps {
  reason: string;
  resolverLabel?: string;
  resolvedByText?: string;
}

/** Explains why a workflow step is blocked and which role resolves it. */
export function BlockerNotice({ reason, resolverLabel, resolvedByText }: BlockerNoticeProps) {
  return (
    <div className="ui-blocker-notice" role="status">
      <LockKeyhole size={16} aria-hidden="true" />
      <div>
        <strong>{reason}</strong>
        {resolvedByText && (
          <small>
            {resolverLabel ? `${resolverLabel}: ` : ""}
            {resolvedByText}
          </small>
        )}
      </div>
    </div>
  );
}
