import "./UserAvatar.css";

const AVATAR_COLORS = [
  "#3267f8",
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
];

const getColor = (name) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++)
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const getInitials = (name) => {
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const UserAvatar = ({ name, size = 32 }) => {
  const color = getColor(name);
  const initials = getInitials(name);

  return (
    <div
      className="user-avatar"
      style={{
        width: size,
        height: size,
        background: color + "20",
        color,
        fontSize: size * 0.35,
        borderRadius: size * 0.3,
      }}
    >
      {initials}
    </div>
  );
};

export default UserAvatar;
