export const getRefreshToken = () => {
  try {
    const storedUser = localStorage.getItem("user_details");
    return storedUser ? JSON.parse(storedUser)?.refresh_token : null;
  } catch {
    return null;
  }
};
