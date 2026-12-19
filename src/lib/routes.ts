import type { TranslationKey } from "./translations";

export interface WorkspaceRoute {
  path: string;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
  permission: string;
}

export type SystemRole =
  | "FIRST_MANAGER"
  | "SECOND_MANAGER"
  | "DESIGNER"
  | "ACCOUNTANT"
  | "PRINT_LEAD"
  | "PRINT_OPERATOR"
  | "GARMENT_LEAD"
  | "GARMENT_OPERATOR"
  | "SYSTEM_ADMIN";

const ROLE_ROUTE_ALLOWLIST: Record<SystemRole, ReadonlySet<string> | null> = {
  // General Manager has full operational & administrative visibility.
  FIRST_MANAGER: null,
  SECOND_MANAGER: new Set([
    "/dashboard",
    "/orders",
    "/orders/new",
    "/orders/:id",
    "/clients",
    "/clients/:id",
    "/design-queue",
    "/floor-tickets",
    "/floor-tickets/:ticketId",
    "/floor-in-production",
    "/floor-completed",
    "/output-logger",
    "/inventory",
    "/billing",
    "/reports",
    "/audit-log",
    "/users",
    "/profile",
    "/settings",
    "/alerts",
  ]),
  ACCOUNTANT: new Set([
    "/dashboard",
    "/billing",
    "/clients",
    "/clients/:id",
    "/orders/:id",
    "/reports",
    "/profile",
    "/settings",
    "/alerts",
  ]),
  DESIGNER: new Set([
    "/dashboard",
    "/design-queue",
    "/orders/:id",
    "/profile",
    "/settings",
    "/alerts",
  ]),
  PRINT_LEAD: new Set([
    "/dashboard",
    "/floor-tickets",
    "/floor-tickets/:ticketId",
    "/floor-in-production",
    "/floor-completed",
    "/output-logger",
    "/floor-inventory",
    "/profile",
    "/settings",
    "/alerts",
  ]),
  GARMENT_LEAD: new Set([
    "/dashboard",
    "/floor-tickets",
    "/floor-tickets/:ticketId",
    "/floor-in-production",
    "/floor-completed",
    "/output-logger",
    "/floor-inventory",
    "/profile",
    "/settings",
    "/alerts",
  ]),
  PRINT_OPERATOR: new Set([
    "/dashboard",
    "/floor-tickets",
    "/floor-tickets/:ticketId",
    "/floor-in-production",
    "/floor-completed",
    "/output-logger",
    "/profile",
    "/settings",
    "/alerts",
  ]),
  GARMENT_OPERATOR: new Set([
    "/dashboard",
    "/floor-tickets",
    "/floor-tickets/:ticketId",
    "/floor-in-production",
    "/floor-completed",
    "/output-logger",
    "/profile",
    "/settings",
    "/alerts",
  ]),
  SYSTEM_ADMIN: new Set([
    "/dashboard",
    "/users",
    "/audit-log",
    "/profile",
    "/settings",
    "/alerts",
  ]),
};

export function canRoleAccessRoute(role: string | undefined, routePath: string): boolean {
  if (!role) return false;
  if (!(role in ROLE_ROUTE_ALLOWLIST)) return true;
  const allowlist = ROLE_ROUTE_ALLOWLIST[role as SystemRole];
  if (allowlist === null) return true;
  return allowlist.has(routePath);
}

export function canUserAccessRoute(
  user: { role?: string; permissions: string[] } | null | undefined,
  route: WorkspaceRoute | undefined,
): boolean {
  if (!user || !route) return false;
  return user.permissions.includes(route.permission) && canRoleAccessRoute(user.role, route.path);
}

export const workspaceRoutes: WorkspaceRoute[] = [
  {
    path: "/dashboard",
    titleKey: "overviewNav",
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
    path: "/floor-in-production",
    titleKey: "inProductionNav",
    descriptionKey: "productionTicketsDescription",
    permission: "production:read",
  },
  {
    path: "/floor-completed",
    titleKey: "completedNav",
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
    descriptionKey: "reportsDescription",
    permission: "reports:read",
  },
  {
    path: "/audit-log",
    titleKey: "auditLog",
    descriptionKey: "auditLogDescription",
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
