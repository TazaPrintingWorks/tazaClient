export const getUser = () => {
  try {
    const storedUser = localStorage.getItem("user_details");
    return storedUser ? JSON.parse(storedUser)?.user : null;
  } catch {
    return null;
  }
};
