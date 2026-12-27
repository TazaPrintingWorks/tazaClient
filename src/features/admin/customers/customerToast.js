/**
 * Toast adapter for customer pages.
 *
 * Review fix:
 * - Replaces browser alert() with the app's existing custom toast system.
 * - The current ToastProvider uses showToast(type, payload), so this helper
 *   keeps customer components clean and consistent.
 */
import { getApiErrorMessage as sharedGetApiErrorMessage } from "../../../utils/phoneInput";

export const notifySuccess = (toast, message) => {
  if (toast?.showToast) {
    toast.showToast("success", message);
    return;
  }

  console.info(message);
};

export const notifyError = (toast, message) => {
  if (toast?.showToast) {
    toast.showToast("error", message);
    return;
  }

  console.error(message);
};

export const getApiErrorMessage = (error, fallback) =>
  sharedGetApiErrorMessage(error, fallback);
