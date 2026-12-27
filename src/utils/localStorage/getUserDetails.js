export const getUserDetails = () => {
  try {
    const storedUser = localStorage.getItem("user_details");
    return storedUser ? JSON.parse(storedUser) : null;
  } catch {
    return null;
  }
};
