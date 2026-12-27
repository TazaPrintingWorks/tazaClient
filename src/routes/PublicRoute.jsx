import { Navigate, Outlet } from "react-router-dom";
import useAuth from "../hooks/useAuth";

const PublicRoute = () => {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    // If already logged in, redirect them away from login/register pages
    return <Navigate to="/dashboard" replace />;
  }

  // If not logged in, allow them to view the auth pages
  return <Outlet />;
};

export default PublicRoute;
