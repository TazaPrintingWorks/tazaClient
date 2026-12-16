import type { TranslationKey } from "./translations";

export interface WorkspaceRoute {
  path: string;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
  permission: string;
}

export const workspaceRoutes: WorkspaceRoute[] = [
  {
    path: "/dashboard",
    titleKey: "dashboard",
    descriptionKey: "backendContractText",
    permission: "dashboard:read",
  },
  {
    path: "/orders",
    titleKey: "orders",
    descriptionKey: "backendContractText",
    permission: "orders:read",
  },
  {
    path: "/orders/new",
    titleKey: "newOrder",
    descriptionKey: "backendContractText",
    permission: "orders:create",
  },
  {
    path: "/orders/:id",
    titleKey: "orders",
    descriptionKey: "backendContractText",
    permission: "orders:read",
  },
  {
    path: "/clients",
    titleKey: "clients",
    descriptionKey: "backendContractText",
    permission: "clients:read",
  },
  {
    path: "/clients/:id",
    titleKey: "clients",
    descriptionKey: "backendContractText",
    permission: "clients:read",
  },
  {
    path: "/design-queue",
    titleKey: "designQueue",
    descriptionKey: "designQueueDescription",
    permission: "design:read",
  },
  {
    path: "/floor-tickets",
    titleKey: "floorTickets",
    descriptionKey: "productionTicketsDescription",
    permission: "production:read",
  },
  {
    path: "/floor-tickets/:ticketId",
    titleKey: "floorTickets",
    descriptionKey: "productionTicketsDescription",
    permission: "production:read",
  },
  {
    path: "/inventory",
    titleKey: "inventory",
    descriptionKey: "inventoryDescription",
    permission: "inventory:read",
  },
  {
    path: "/floor-inventory",
    titleKey: "floorInventory",
    descriptionKey: "floorInventoryDescription",
    permission: "floor-inventory:read",
  },
  {
    path: "/billing",
    titleKey: "billing",
    descriptionKey: "backendContractText",
    permission: "billing:read",
  },
  {
    path: "/reports",
    titleKey: "reports",
    descriptionKey: "moduleUnavailableText",
    permission: "reports:read",
  },
  {
    path: "/audit-log",
    titleKey: "auditLog",
    descriptionKey: "moduleUnavailableText",
    permission: "audit:read",
  },
  {
    path: "/users",
    titleKey: "userManagement",
    descriptionKey: "userManagementDescription",
    permission: "users:read",
  },
  {
    path: "/profile",
    titleKey: "myProfile",
    descriptionKey: "profileDescription",
    permission: "profile:read",
  },
  {
    path: "/settings",
    titleKey: "settings",
    descriptionKey: "settingsDescription",
    permission: "settings:read",
  },
  {
    path: "/output-logger",
    titleKey: "outputLogger",
    descriptionKey: "productionTicketsDescription",
    permission: "production:read",
  },
  {
    path: "/alerts",
    titleKey: "alerts",
    descriptionKey: "alertsDescription",
    permission: "notifications:read",
  },
];
