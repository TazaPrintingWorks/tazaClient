/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useToast } from "../../../hooks/useToast";
import authService from "../../../services/authService";
import DeveloperAttribution from "../../../component/developerAttribution/DeveloperAttribution";
import AuthLeftPanel from "../AuthLeftPanel";
import "./OtpVerification.css";

const GlobeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="16" height="16">
    <circle cx="12" cy="12" r="9" stroke="#555" strokeWidth="1.6" />
    <path d="M12 3c-2.5 2.5-4 5.6-4 9s1.5 6.5 4 9" stroke="#555" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M12 3c2.5 2.5 4 5.6 4 9s-1.5 6.5-4 9" stroke="#555" strokeWidth="1.6" strokeLinecap="round" />
    <line x1="3" y1="12" x2="21" y2="12" stroke="#555" strokeWidth="1.6" />
  </svg>
);

const ChevronDown = () => (
  <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
    <path d="M6 9l6 6 6-6" stroke="#555" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const PhoneDotsIcon = () => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="phone-dots-icon">
    <rect x="16" y="6" width="32" height="52" rx="5" stroke="currentColor" strokeWidth="3" />
    <rect x="20" y="12" width="24" height="28" rx="2" stroke="currentColor" strokeWidth="2.5" />
    <circle cx="32" cy="46" r="2" fill="currentColor" />
    <circle cx="25" cy="22" r="1.8" fill="currentColor" />
    <circle cx="32" cy="22" r="1.8" fill="currentColor" />
    <circle cx="39" cy="22" r="1.8" fill="currentColor" />
  </svg>
);

export default function OtpVerification() {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [timer, setTimer] = useState(45);
  const [canResend, setCanResend] = useState(false);
  const [loading, setLoading] = useState(false);
  const inputRefs = useRef([]);
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const email = location.state?.email;

  useEffect(() => {
    if (!email) {
      navigate("/forgot-password", { replace: true });
    }
  }, [email, navigate]);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => setTimer((t) => t - 1), 1000);
      return () => clearInterval(interval);
    }
    setCanResend(true);
  }, [timer]);

  const handleChange = (index, value) => {
    if (!/^\d?$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = () => {
    if (!canResend) return;
    authService
      .forgotPassword(email)
      .then(() => {
        setTimer(45);
        setCanResend(false);
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
        showToast("success", "OTP resent successfully");
      })
      .catch((error) => {
        showToast("error", error.response?.data?.detail || error.message);
      });
  };

  const handleVerify = () => {
    const code = otp.join("");
    if (code.length !== 6) {
      showToast("error", "Please enter the full 6-digit code");
      return;
    }
    setLoading(true);
    authService
      .verifyOtp(email, code)
      .then(() => {
        navigate("/reset-password", { state: { email } });
      })
      .catch((error) => {
        showToast("error", error.response?.data?.detail || error.message);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  if (!email) {
    return null;
  }

  return (
    <div className="login-root">
      <AuthLeftPanel className="login-left" />

      <div className="login-right">
        <div className="lang-selector">
          <GlobeIcon />
          <span>English</span>
          <ChevronDown />
        </div>
        <div className="form-wrapper otp-card">
          <div className="otp-icon-wrap">
            <PhoneDotsIcon />
          </div>

          <h2 className="otp-title">OTP Verification</h2>

          <p className="otp-desc">
            Enter the six digit code sent to <strong>{email}</strong>
          </p>

          <div className="otp-inputs">
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => (inputRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className="otp-box"
                autoFocus={index === 0}
              />
            ))}
          </div>

          <p className="otp-resend">
            Didn&apos;t receive the code?{" "}
            {canResend ? (
              <span className="resend-link" onClick={handleResend}>
                Resend OTP
              </span>
            ) : (
              <span className="resend-timer">
                Resend OTP available in {formatTime(timer)}
              </span>
            )}
          </p>

          <button
            type="button"
            className="btn-signin"
            onClick={handleVerify}
            disabled={loading || otp.join("").length !== 6}
          >
            {loading ? <span className="spinner" /> : "Verify"}
          </button>

          <p className="otp-back">
            <Link to="/login">Back to login</Link>
          </p>
        </div>
        <footer className="login-footer">
          <div>&copy; {new Date().getFullYear()} Taza Printing Works. All rights reserved.</div>
          <DeveloperAttribution className="login-dev-attribution" />
        </footer>
      </div>
    </div>
  );
}
