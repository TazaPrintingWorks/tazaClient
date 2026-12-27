import { useEffect, useRef, useState } from "react";
import "./OtpInput.css";

export default function OtpInput({ onSubmit, onResend, loading, resendSeconds = 45 }) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [timer, setTimer] = useState(resendSeconds);
  const inputRefs = useRef([]);
  const canResend = timer <= 0;

  useEffect(() => {
    if (timer <= 0) return undefined;
    const interval = setInterval(() => setTimer((t) => t - 1), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleChange = (index, value) => {
    if (!/^\d?$/.test(value)) return;
    const next = [...otp];
    next[index] = value;
    setOtp(next);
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
    onResend?.();
    setTimer(resendSeconds);
    setOtp(["", "", "", "", "", ""]);
    inputRefs.current[0]?.focus();
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const code = otp.join("");

  return (
    <div className="otpin-wrap">
      <div className="otpin-boxes">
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
            className="otpin-box"
            autoFocus={index === 0}
          />
        ))}
      </div>
      <p className="otpin-resend">
        Didn&apos;t receive the code?{" "}
        {canResend ? (
          <span className="otpin-resend-link" onClick={handleResend}>
            Resend OTP
          </span>
        ) : (
          <span className="otpin-resend-timer">Resend available in {formatTime(timer)}</span>
        )}
      </p>
      <button
        type="button"
        className="otpin-submit"
        onClick={() => onSubmit(code)}
        disabled={loading || code.length !== 6}
      >
        {loading ? <span className="otpin-spinner" /> : "Verify"}
      </button>
    </div>
  );
}
