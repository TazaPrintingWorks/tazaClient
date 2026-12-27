import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";

const setPasswordSchema = yup.object({
  new_password: yup
    .string()
    .min(8, "Password must be at least 8 characters")
    .required("New password is required"),
  confirm_password: yup
    .string()
    .oneOf([yup.ref("new_password")], "Passwords must match")
    .required("Please confirm your new password"),
});


export default function SetPasswordForm({
  onSubmit,
  submitting,
  submitLabel = "Reset Password",
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(setPasswordSchema),
    defaultValues: { new_password: "", confirm_password: "" },
  });

  return (
    <form className="login-form" onSubmit={handleSubmit(onSubmit)}>
      <div className="field-group">
        <label className="field-label">New Password</label>
        <div className={`input-wrap ${errors.new_password ? "error" : ""}`}>
          <input
            type="password"
            className="input-field"
            placeholder="Enter new password"
            autoComplete="new-password"
            {...register("new_password")}
          />
        </div>
        {errors.new_password && (
          <p className="error-message">{errors.new_password.message}</p>
        )}
      </div>

      <div className="field-group">
        <label className="field-label">Confirm Password</label>
        <div
          className={`input-wrap ${errors.confirm_password ? "error" : ""}`}
        >
          <input
            type="password"
            className="input-field"
            placeholder="Confirm new password"
            autoComplete="new-password"
            {...register("confirm_password")}
          />
        </div>
        {errors.confirm_password && (
          <p className="error-message">{errors.confirm_password.message}</p>
        )}
      </div>

      <button
        type="submit"
        className={`btn-signin ${submitting ? "loading" : ""}`}
        disabled={submitting}
      >
        {submitting ? <span className="btn-signin-spinner" /> : submitLabel}
      </button>
    </form>
  );
}
