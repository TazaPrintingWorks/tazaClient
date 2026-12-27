import { useCallback, useEffect, useId, useRef, useState } from "react";
import "./LockedModal.css";

const modalLockStack = [];

/**
 * Enforces strict modal lock behavior:
 * - Blocks backdrop click dismissal and triggers a brief ~250ms shake/border cue
 * - Blocks Escape key dismissal on the active topmost modal and triggers the lock cue
 * - Auto-focuses the first interactive form control on open
 */
export function useModalLock(isOpen = true, { autoFocus = true } = {}) {
  const modalId = useId();
  const [isShaking, setIsShaking] = useState(false);
  const timerRef = useRef(null);
  const containerRef = useRef(null);

  const triggerLockCue = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsShaking(false);
    requestAnimationFrame(() => {
      setIsShaking(true);
      timerRef.current = setTimeout(() => {
        setIsShaking(false);
      }, 260);
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    modalLockStack.push(modalId);

    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      const topId = modalLockStack[modalLockStack.length - 1];
      if (topId !== modalId) return;
      event.preventDefault();
      event.stopPropagation();
      triggerLockCue();
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      const idx = modalLockStack.lastIndexOf(modalId);
      if (idx !== -1) modalLockStack.splice(idx, 1);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isOpen, modalId, triggerLockCue]);

  useEffect(() => {
    if (!isOpen || !autoFocus) return undefined;
    const focusTimer = setTimeout(() => {
      const root = containerRef.current;
      if (!root) return;
      if (root.contains(document.activeElement) && document.activeElement !== root) return;
      const candidate =
        root.querySelector(
          'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])',
        ) ||
        root.querySelector(
          'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([aria-label="Close"]):not([disabled])',
        );
      if (candidate && typeof candidate.focus === "function") {
        candidate.focus({ preventScroll: true });
      }
    }, 35);
    return () => clearTimeout(focusTimer);
  }, [isOpen, autoFocus]);

  const handleOverlayMouseDown = useCallback(
    (event) => {
      if (event.target === event.currentTarget) {
        event.preventDefault();
        triggerLockCue();
      }
    },
    [triggerLockCue],
  );

  const handleOverlayClick = useCallback((event) => {
    if (event.target === event.currentTarget) {
      event.stopPropagation();
    }
  }, []);

  return {
    containerRef,
    isShaking,
    lockClassName: isShaking ? "ita-modal-locked-shake" : "",
    triggerLockCue,
    overlayProps: {
      onMouseDown: handleOverlayMouseDown,
      onClick: handleOverlayClick,
    },
    containerProps: {
      ref: containerRef,
      onMouseDown: (event) => event.stopPropagation(),
      onClick: (event) => event.stopPropagation(),
    },
  };
}

export default useModalLock;
