import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

interface NextActionCardProps {
  eyebrow: string;
  stageLabel: string;
  ownerLabel?: string;
  ownerValue?: string;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  blocker?: ReactNode;
}

/** Highlights current stage, owner role, primary next step, or inline blocker explanation. */
export function NextActionCard({
  eyebrow,
  stageLabel,
  ownerLabel,
  ownerValue,
  primaryAction,
  secondaryActions,
  blocker,
}: NextActionCardProps) {
  return (
    <section className="content-card ui-next-action-card" aria-label={eyebrow}>
      <div className="ui-next-action-main">
        <div>
          <p className="page-eyebrow">{eyebrow}</p>
          <div className="ui-next-action-stage">
            <ArrowRight size={16} aria-hidden="true" />
            <strong>{stageLabel}</strong>
            {ownerValue && (
              <span className="ui-owner-pill">
                {ownerLabel ? `${ownerLabel}: ` : ""}
                {ownerValue}
              </span>
            )}
          </div>
        </div>
        {(primaryAction || secondaryActions) && (
          <div className="ui-next-action-buttons">
            {primaryAction}
            {secondaryActions}
          </div>
        )}
      </div>
      {blocker && <div className="ui-next-action-blocker">{blocker}</div>}
    </section>
  );
}
