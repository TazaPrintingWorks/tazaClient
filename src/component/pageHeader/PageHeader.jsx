import { Fragment } from "react";
import { IconChevronRight, IconHome } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import useTranslation from "../../hooks/useTranslation";

/**
 * Unified Taza PageHeader matching Stock & Inventory, Clients,
 * Pricing & Payment, and Users alignment and Home-icon breadcrumbs.
 */
export default function PageHeader({
  title,
  subtitle = "",
  breadcrumbs = [],
  actions = null,
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="taza-page-header">
      <div className="taza-page-header-copy">
        <h1 className="taza-page-title">{t(title)}</h1>
        {subtitle && <p className="taza-page-subtitle">{t(subtitle)}</p>}

        {breadcrumbs.length > 0 && (
          <nav className="taza-breadcrumb" aria-label="Breadcrumb">
            {breadcrumbs.map((item, i) => {
              const isLast = i === breadcrumbs.length - 1;
              const isFirst = i === 0;
              const label = typeof item === "string" ? item : item.label;
              const rawHref = typeof item === "string" ? null : item.href;
              const targetHref =
                rawHref === "/" ? "/dashboard" : rawHref;

              return (
                <Fragment key={`${label}-${i}`}>
                  {isFirst && <IconHome size={14} className="taza-bc-home-icon" />}
                  {targetHref && !isLast ? (
                    <button
                      type="button"
                      className="taza-bc-link"
                      onClick={() => navigate(targetHref)}
                    >
                      {t(label)}
                    </button>
                  ) : (
                    <span className={isLast ? "taza-bc-current" : "taza-bc-item"}>
                      {t(label)}
                    </span>
                  )}
                  {!isLast && (
                    <IconChevronRight size={13} className="taza-bc-sep" />
                  )}
                </Fragment>
              );
            })}
          </nav>
        )}
      </div>

      {actions && <div className="taza-page-actions">{actions}</div>}
    </div>
  );
}
