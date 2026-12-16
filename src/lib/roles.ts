export const roleIds = [
  "FIRST_MANAGER",
  "SECOND_MANAGER",
  "DESIGNER",
  "ACCOUNTANT",
  "PRINT_LEAD",
  "PRINT_OPERATOR",
  "GARMENT_LEAD",
  "GARMENT_OPERATOR",
  "SYSTEM_ADMIN",
] as const;

export type RoleId = (typeof roleIds)[number];
