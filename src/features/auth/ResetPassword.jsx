import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useToast } from "../../hooks/useToast";
import authService from "../../services/authService";
import SetPasswordForm from "./SetPasswordForm";
import DeveloperAttribution from "../../component/developerAttribution/DeveloperAttribution";
import AuthLeftPanel from "./AuthLeftPanel";
import "./login/Login.css";

export default function ResetPassword() {
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const email = location.state?.email;

  useEffect(() => {
    if (!email) {
      navigate("/forgot-password", { replace: true });
    }
  }, [email, navigate]);

  const onSubmit = (data) => {
    setSubmitting(true);
    authService
      .resetPassword(email, data.new_password)
      .then((response) => {
        showToast("success", response.message || "Password reset successfully.");
        navigate("/login");
      })
      .catch((error) => {
        showToast("error", error.response?.data?.detail || error.message);
      })
      .finally(() => {
        setSubmitting(false);
      });
  };

  if (!email) {
    return null;
  }

  return (
    <div className="login-root">
      <AuthLeftPanel className="login-left" />

      <div className="login-right">
        <div className="form-wrapper">
          <div className="form-header">
            <h2 className="form-title">Set New Password</h2>
            <p className="form-subtitle">
              Choose a new password for <strong>{email}</strong>
            </p>
          </div>

          <SetPasswordForm
            onSubmit={onSubmit}
            submitting={submitting}
            submitLabel="Reset Password"
          />
        </div>
        <footer className="login-footer">
          <DeveloperAttribution className="login-dev-attribution" />
        </footer>
      </div>
    </div>
  );
}
