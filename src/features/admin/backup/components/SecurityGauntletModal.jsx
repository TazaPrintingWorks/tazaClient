import { useState } from "react";
import { IconAlertTriangle, IconX } from "@tabler/icons-react";
import OtpInput from "@/component/otpInput/OtpInput";
import useModalLock from "@/component/lockedModal/useModalLock";
import { useToast } from "@/hooks/useToast";
import "./SecurityGauntletModal.css";

export default function SecurityGauntletModal({
  title,
  warningDescription,
  danger = true,
  extraFieldLabel,
  onRequestOtp,
  onSubmit,
  onClose,
  requireDateRange = false,
  blockedReason = "",
  otpAction = "backup_only",
  confirmationPhrase = "",
}) {
  const [step, setStep] = useState(requireDateRange ? "range" : "warning"); // range -> warning -> password -> otp
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [password, setPassword] = useState("");
  const [extraField, setExtraField] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [requestingOtp, setRequestingOtp] = useState(false);
  const { showToast } = useToast();
  const { lockClassName, overlayProps, containerProps } = useModalLock(true);

  const handleContinueFromWarning = () => setStep("password");

  const handleContinueFromPassword = async (e) => {
    e.preventDefault();
    if (!password) return;
    setRequestingOtp(true);
    try {
      await onRequestOtp({ password, action: otpAction });
      showToast("success", "OTP sent to your email.");
      setStep("otp");
    } catch (error) {
      showToast("error", error.response?.data?.detail || error.message);
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleFinalSubmit = async (otp) => {
    if (confirmationPhrase && confirmation !== confirmationPhrase) {
      showToast("error", `Type ${confirmationPhrase} exactly to continue.`);
      return;
    }
    if (extraFieldLabel && !extraField) {
      showToast("error", `${extraFieldLabel} is required.`);
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({ password, otp, extraField, start_date: startDate, end_date: endDate, confirmation });
    } catch (error) {
      showToast("error", error.response?.data?.detail || error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sgm-overlay" role="presentation" {...overlayProps}>
      <div
        className={`sgm-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <button className="sgm-x" type="button" onClick={onClose} aria-label="Close">
          <IconX size={16} />
        </button>

        {step === "range" && (
          <form onSubmit={(e) => {
            e.preventDefault();
            if (startDate && endDate && startDate <= endDate && !blockedReason) setStep("warning");
          }}>
            <h3 className="sgm-title">Choose data clearing time frame</h3>
            <p className="sgm-desc">Select the inclusive period of business records to clear. The Super Admin account must remain protected.</p>
            <div className="sgm-range-fields">
              <label>From<input type="date" required value={startDate} max={endDate || undefined} onChange={(e) => setStartDate(e.target.value)} /></label>
              <label>To<input type="date" required value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} /></label>
            </div>
            {blockedReason && <p className="sgm-safety-note" role="status">{blockedReason}</p>}
            <div className="sgm-actions">
              <button className="sgm-btn-cancel" type="button" onClick={onClose}>Cancel</button>
              <button className="sgm-btn-danger" type="submit" disabled={!startDate || !endDate || startDate > endDate || !!blockedReason}>Continue</button>
            </div>
          </form>
        )}

        {step === "warning" && (
          <>
            <div className={`sgm-icon-wrap${danger ? " sgm-icon-wrap--danger" : ""}`}>
              <IconAlertTriangle size={28} stroke={1.8} />
            </div>
            <h3 className="sgm-title">{title}</h3>
            <div className="sgm-desc">{warningDescription}</div>
            {blockedReason && <p role="alert" className="sgm-safety-note">{blockedReason}</p>}
            <div className="sgm-actions">
              <button className="sgm-btn-cancel" type="button" onClick={requireDateRange ? () => setStep("range") : onClose}>
                {requireDateRange ? "Back" : "Cancel"}
              </button>
              <button
                className={danger ? "sgm-btn-danger" : "sgm-btn-primary"}
                type="button"
                onClick={handleContinueFromWarning}
                disabled={!!blockedReason}
              >
                Continue
              </button>
            </div>
          </>
        )}

        {step === "password" && (
          <form onSubmit={handleContinueFromPassword}>
            <h3 className="sgm-title">Confirm your password</h3>
            <p className="sgm-desc">
              Re-enter your account password to continue with this action.
            </p>
            <input
              type="password"
              className="sgm-input"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
            />
            <div className="sgm-actions">
              <button
                className="sgm-btn-cancel"
                type="button"
                onClick={() => setStep("warning")}
              >
                Back
              </button>
              <button className="sgm-btn-primary" type="submit" disabled={requestingOtp}>
                {requestingOtp ? <span className="sgm-spinner" /> : "Continue"}
              </button>
            </div>
          </form>
        )}

        {step === "otp" && (
          <>
            <h3 className="sgm-title">Enter the OTP</h3>
            <p className="sgm-desc">Enter the 6-digit code sent to the email address on your account.</p>
            {extraFieldLabel && (
              <input
                type="password"
                className="sgm-input"
                placeholder={extraFieldLabel}
                value={extraField}
                onChange={(e) => setExtraField(e.target.value)}
                required
              />
            )}
            {confirmationPhrase && (
              <label className="sgm-confirm-label">
                <span>Type <strong>{confirmationPhrase}</strong> to authorize the reset.</span>
                <input className="sgm-input" autoComplete="off" value={confirmation}
                  onChange={e => setConfirmation(e.target.value)}
                  placeholder={confirmationPhrase} aria-label="Destructive operation confirmation" />
              </label>
            )}
            <OtpInput
              onSubmit={handleFinalSubmit}
              onResend={() => onRequestOtp({ password, action: otpAction })}
              loading={submitting}
            />
          </>
        )}
      </div>
    </div>
  );
}
