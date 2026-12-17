import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
}

/** Standard calm page header: title + 1-line context + max one primary CTA on the right. */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  backTo,
  backLabel,
  primaryAction,
  secondaryActions,
}: PageHeaderProps) {
  return (
    <div className="page-heading-row ui-page-header">
      <div className="ui-page-header-copy">
        {backTo && backLabel && (
          <Link className="back-link" to={backTo}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>
        )}
        {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {(secondaryActions || primaryAction) && (
        <div className="ui-page-header-actions">
          {secondaryActions}
          {primaryAction}
        </div>
      )}
    </div>
  );
}
