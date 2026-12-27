import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import useAuth from "../../../hooks/useAuth";
import { useSelector, useDispatch } from "react-redux";
import {
  selectNotifications,
  selectUnreadCount,
  markAsRead,
  markAllAsRead,
  fetchNotificationsAsync,
  fetchUnreadCountAsync,
} from "../../../stateManagement/slices/notification/notificationSlice";
import NotificationCard from "../notificationCard/NotificationCard";
import { IconBell, IconCheck } from "@tabler/icons-react";

import "./NotificationPopover.css";

const moduleRouteMap = {
  STOCK: "/inventory",
  JOB: "/workflow",
  CUSTOMER: "/customers",
  PAYMENT: "/payment-pricing",
  ATTENDANCE: "/attendance",
  AUTH: "/users",
  BACKUP: "/settings",
  AUDIT: "/reports",
  SYSTEM: "/settings",
};

export default function NotificationPopover({ onClose }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const notifications = useSelector(selectNotifications);
  const unreadCount = useSelector(selectUnreadCount);
  const popoverRef = useRef(null);

  const recentNotifications = notifications.slice(0, 5);

  useEffect(() => {
    dispatch(fetchNotificationsAsync());
    dispatch(fetchUnreadCountAsync());
  }, [dispatch]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  function handleNotificationClick(notification) {
    const route = moduleRouteMap[notification.module];
    if (route) {
      // List pages exist for every role; not every module has a detail route.
      const currentRole = String(user?.role || "").toLowerCase();
      const target = notification.module === "PAYMENT" && ["first_manager", "second_manager"].includes(currentRole)
        ? "/workflow"
        : notification.module === "PAYMENT" && !["admin", "finance"].includes(currentRole)
          ? "/settings/notifications"
          : route;
      navigate(target);
      onClose();
    }
  }

  function handleMarkRead(id) {
    dispatch(markAsRead(id));
  }

  function handleMarkAllRead() {
    dispatch(markAllAsRead());
  }

  function handleViewAll() {
    navigate("/settings/notifications");
    onClose();
  }

  return (
    <div className="notification-popover" ref={popoverRef}>
      <div className="notification-popover__header">
        <div className="notification-popover__header-left">
          <IconBell size={18} />
          <span>Notifications</span>
          {unreadCount > 0 && (
            <span className="notification-popover__count">{unreadCount}</span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            className="notification-popover__mark-all"
            onClick={handleMarkAllRead}
          >
            <IconCheck size={14} />
            Mark all read
          </button>
        )}
      </div>

      <div className="notification-popover__list">
        {recentNotifications.length === 0 ? (
          <div className="notification-popover__empty">
            <IconBell size={32} />
            <p>No notifications yet</p>
          </div>
        ) : (
          recentNotifications.map((n) => (
            <NotificationCard
              key={n.id}
              notification={n}
              onMarkRead={handleMarkRead}
              onClick={handleNotificationClick}
              compact
            />
          ))
        )}
      </div>

      {notifications.length > 5 && (
        <div className="notification-popover__footer">
          <button onClick={handleViewAll}>View All Notifications</button>
        </div>
      )}
    </div>
  );
}
