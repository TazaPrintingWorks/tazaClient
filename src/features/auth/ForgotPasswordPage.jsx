import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../hooks/useToast";
import authService from "../../services/authService";
import DeveloperAttribution from "../../component/developerAttribution/DeveloperAttribution";
import AuthLeftPanel from "./AuthLeftPanel";
import "./login/Login.css";

const forgotPasswordSchema = yup.object({
  email: yup
    .string()
    .required("Email is required")
    .email("Please enter a valid email address"),
});

export default function ForgotPassword() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = (data) => {
    setLoading(true);
    authService
      .forgotPassword(data.email)
      .then((response) => {
        showToast("success", response.message || "OTP sent to your email.");
        navigate("/otp-verification", { state: { email: data.email } });
      })
      .catch((error) => {
        showToast("error", error.response?.data?.detail || error.message);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  return (
    <div className="login-root">
      <AuthLeftPanel className="login-left" />

      <div className="login-right">
        <div className="form-wrapper">
          <div className="form-header">
            <h2 className="form-title">Forgot Password?</h2>
            <p className="form-subtitle">
              Enter your email and we'll send you a one-time code to reset
              your password.
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit(onSubmit)}>
            <div className="field-group">
              <label className="field-label">Email</label>
              <div className={`input-wrap ${errors.email ? "error" : ""}`}>
                <input
                  type="email"
                  className="input-field"
                  placeholder="Enter your email"
                  autoComplete="email"
                  {...register("email")}
                />
              </div>
              {errors.email && (
                <p className="error-message">{errors.email.message}</p>
              )}
            </div>

            <button
              type="submit"
              className={`btn-signin ${loading ? "loading" : ""}`}
              disabled={loading}
            >
              {loading ? <span className="btn-signin-spinner" /> : "Send OTP"}
            </button>
          </form>

          <p className="contact-admin">
            <span
              className="signin-link"
              onClick={() => navigate("/login")}
              style={{ cursor: "pointer" }}
            >
              Back to login
            </span>
          </p>
        </div>
        <footer className="login-footer">
          <DeveloperAttribution className="login-dev-attribution" />
        </footer>
      </div>
    </div>
  );
}
