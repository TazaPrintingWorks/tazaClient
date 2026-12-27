import { getUserDetails } from "./getUserDetails";

export const updateTokens = ({ access_token }) => {
  const data = getUserDetails();

  localStorage.setItem(
    "user_details",
    JSON.stringify({
      ...data,
      access_token,
    }),
  );
};
