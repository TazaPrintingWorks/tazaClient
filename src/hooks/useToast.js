/**
 * useToast.js
 * Pure JavaScript — no JSX syntax allowed.
 */
import { createContext, useContext } from "react";

// Just create the context container here
export const ToastContext = createContext(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
