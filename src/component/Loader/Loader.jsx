import useTranslation from "../../hooks/useTranslation";
import "./Loader.css";

/**
 * Shared Taza preloader displaying the centered Taza logo over a foggy
 * translucent veil with animated Loading text below the logo.
 */
export default function Loader({ inline = false, label = "Loading..." }) {
  const { t } = useTranslation();
  return (
    <div
      className={inline ? "ipd-loader-inline" : "ipd-loader-overlay"}
      role="status"
      aria-live="polite"
      aria-label={t(label)}
    >
      <div className={`taza-loader-stack${inline ? " taza-loader-stack--inline" : ""}`}>
        <div className="taza-pulse-badge">
          <img
            src="/assets/taza-preloader-logo.png"
            alt={t("Taza Printing Works")}
            className="taza-pulse-logo"
          />
        </div>
        <div className="taza-loader-text" aria-hidden="true">
          <span>{t("Loading")}</span>
          <span className="taza-loader-dots">
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>
    </div>
  );
}
