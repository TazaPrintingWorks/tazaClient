import { useModalLock } from "./useModalLock";
import "./LockedModal.css";

/**
 * Shared locked modal overlay/container enforcing strict Section 1 lock rules:
 * never dismisses on backdrop click or Escape; shows a subtle shake cue instead.
 */
export default function LockedModal({
  isOpen = true,
  overlayClassName = "idme-modal-overlay",
  containerClassName = "idme-modal-container",
  role = "dialog",
  ariaLabelledBy,
  ariaLabel,
  autoFocus = true,
  children,
}) {
  const { lockClassName, overlayProps, containerProps } = useModalLock(isOpen, {
    autoFocus,
  });

  if (!isOpen) return null;

  return (
    <div
      className={`${overlayClassName} ita-locked-overlay`.trim()}
      role="presentation"
      {...overlayProps}
    >
      <div
        className={`${containerClassName} ita-locked-container ${lockClassName}`.trim()}
        role={role}
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        {...containerProps}
      >
        {children}
      </div>
    </div>
  );
}
