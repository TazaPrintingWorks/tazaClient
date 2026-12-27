import { Outlet } from "react-router-dom";

const AuthLayout = () => {
  return (
    <div
      style={{
        height: "100%",
        backgroundColor: "#f0f2f5",
      }}
    >
      <div
        style={{
          width: "100%",
        }}
      >
        <Outlet />
      </div>
    </div>
  );
};

export default AuthLayout;
