export const getAccessToken = () => {
  try {
    const storedUser = localStorage.getItem("user_details");
    return storedUser ? JSON.parse(storedUser)?.access_token : null;
  } catch {
    return null;
  }
};
