import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./Tooltip.css";

/**
 * Lightweight, theme-aware hover/focus tooltip rendered in a portal so
 * table/sidebar overflow containers never clip it. Uses a short show delay
 * (~180ms) and viewport collision clamping.
 */
export default function Tooltip({
  content,
  children,
  position = "top",
  delay = 180,
  className = "",
}) {
  const triggerRef = useRef(null);
  const timerRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, placement: position });

  const showWithDelay = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setVisible(true), delay);
  };

  const hideNow = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setVisible(false);
  };

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  useEffect(() => {
    if (!visible || !triggerRef.current || !content) return;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;

      let placement = position;
      if (placement === "top" && rect.top < 54) placement = "bottom";
      if (placement === "bottom" && window.innerHeight - rect.bottom < 54) placement = "top";
      if (placement === "left" && rect.left < 160) placement = "right";
      if (placement === "right" && window.innerWidth - rect.right < 160) placement = "left";

      const gap = 8;
      let top = rect.top - gap;
      let left = rect.left + rect.width / 2;

      if (placement === "bottom") {
        top = rect.bottom + gap;
      } else if (placement === "right") {
        top = rect.top + rect.height / 2;
        left = rect.right + gap;
      } else if (placement === "left") {
        top = rect.top + rect.height / 2;
        left = rect.left - gap;
      }

      if (placement === "top" || placement === "bottom") {
        left = Math.max(90, Math.min(window.innerWidth - 90, left));
      }

      setCoords({ top, left, placement });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [visible, position, content]);

  if (!content) return children;

  return (
    <span
      ref={triggerRef}
      className={`ita-tooltip-anchor ${className}`}
      onMouseEnter={showWithDelay}
      onMouseLeave={hideNow}
      onFocus={() => setVisible(true)}
      onBlur={hideNow}
    >
      {children}
      {visible &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            role="tooltip"
            className={`ita-tooltip-bubble ita-tooltip-bubble--${coords.placement}`}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
          >
            {content}
          </span>,
          document.body,
        )}
    </span>
  );
}
