import { FiChevronDown } from "react-icons/fi";

const Field = ({ label, error, children, htmlFor }) => (
  <div className="jobOrderModal-field">
    {label && (
      <label className="jobOrderModal-label" htmlFor={htmlFor}>
        {label}
      </label>
    )}
    {children}
    {error?.message && (
      <span className="jobOrderModal-errorText">{error.message}</span>
    )}
  </div>
);

export default Field;

export const SelectWrap = ({ children, hasError }) => (
  <div
    className={`jobOrderModal-selectWrap ${
      hasError ? "jobOrderModal-inputError" : ""
    }`}
  >
    {children}
    <FiChevronDown className="jobOrderModal-selectIcon" />
  </div>
);
