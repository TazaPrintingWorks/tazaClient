import { useEffect, useState } from "react";
import AuthContext from "./AuthContext";
import { getUser } from "../utils/localStorage/getUser";
import { normalizeProfileImageUrl } from "../utils/profileImageUrl";
import { applyAppearance, readAppearance } from "../utils/appearancePreferences";

function withNormalizedAvatar(userObj) {
  if (!userObj || typeof userObj !== "object") return userObj;
  return {
    ...userObj,
    profile_picture: normalizeProfileImageUrl(userObj.profile_picture),
  };
}

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => withNormalizedAvatar(getUser()) || null);

  useEffect(() => {
    applyAppearance(readAppearance(user?.id));
  }, [user?.id]);

  const login = ({ access_token, refresh_token, user: nextUser }) => {
    const normalizedUser = withNormalizedAvatar(nextUser);
    const fullUserData = { user: normalizedUser, access_token, refresh_token };
    localStorage.setItem("user_details", JSON.stringify(fullUserData));
    setUser(normalizedUser);
    applyAppearance(readAppearance(normalizedUser?.id));
  };

  const logout = () => {
    localStorage.removeItem("user_details");
    setUser(null);
    applyAppearance(readAppearance(null));
  };

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: !!user, role: user?.role, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
