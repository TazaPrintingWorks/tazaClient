import {
  IconDashboard,
  IconLayoutKanban,
  IconSubtask,
  IconUsersGroup,
  IconPalette,
  IconPrinter,
  IconCircleCheck,
  IconBuildingStore,
  IconCash,
  IconUserShield,
  IconUsers,
  IconFingerprint,
  IconReport,
  IconMoneybag,
  IconHistory,
  IconSettings,
  IconAlertTriangle,
  IconPlayerPlay,
  IconFileText,
  IconFileInvoice,
  IconClipboardCheck,
  IconEngine,
} from "@tabler/icons-react";

const ALL_ROLES = [
  "admin",
  "assistant",
  "store_keeper",
  "finance",
  "first_manager",
  "second_manager",
  "designer",
  "operator",
  "print_operator",
  "garment_operator",
];

const OPERATOR_ROLES = ["operator", "print_operator", "garment_operator"];
const NON_OPERATOR_ROLES = ALL_ROLES.filter((r) => !OPERATOR_ROLES.includes(r));

const routeList = [
  {
    type: "group",
    label: "WORKSPACE",
    roles: ALL_ROLES,
  },
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: <IconDashboard size={20} />,
    offset: true,
    roles: ALL_ROLES,
  },
  {
    label: "Workflow Pipeline",
    path: "/workflow",
    exact: true,
    icon: <IconLayoutKanban size={20} />,
    offset: true,
    roles: ["admin"],
  },

  // Dedicated Designer WORKSPACE links (zero finance)
  {
    label: "Design Queue",
    path: "/workflow/design",
    icon: <IconPalette size={20} />,
    offset: true,
    badgeKey: "design_queue",
    roles: ["designer"],
  },
  {
    label: "Completed",
    path: "/workflow/completed",
    icon: <IconCircleCheck size={20} />,
    offset: true,
    badgeKey: "completed_design",
    roles: ["designer"],
  },

  // Dedicated Finance sections
  {
    type: "group",
    label: "JOB ORDER TRACK",
    roles: ["finance"],
  },
  {
    label: "New Approval Queue",
    path: "/workflow/finance",
    icon: <IconClipboardCheck size={20} />,
    offset: true,
    badgeKey: "finance_pending_count",
    roles: ["finance"],
  },
  {
    label: "Completed Jobs",
    path: "/workflow/completed",
    icon: <IconCircleCheck size={20} />,
    offset: true,
    roles: ["finance"],
  },
  {
    type: "group",
    label: "FINANCE",
    roles: ["finance"],
  },
  {
    label: "Price & Payment",
    path: "/payment-pricing",
    icon: <IconCash size={20} />,
    offset: true,
    roles: ["finance"],
  },
  {
    label: "Generate Proforma",
    path: "/finance/proforma",
    icon: <IconFileText size={20} />,
    offset: true,
    roles: ["finance"],
  },
  {
    label: "Generate Invoice",
    path: "/finance/invoice",
    icon: <IconFileInvoice size={20} />,
    offset: true,
    roles: ["finance"],
  },
  {
    label: "Report",
    path: "/reports/finance",
    icon: <IconMoneybag size={20} />,
    offset: true,
    roles: ["finance"],
  },

  // Dedicated Operator PRODUCTIONS section
  {
    type: "group",
    label: "PRODUCTIONS",
    roles: OPERATOR_ROLES,
  },
  {
    label: "New Production Queue",
    path: "/workflow/production",
    icon: <IconPrinter size={20} />,
    offset: true,
    badgeKey: "production_queue",
    roles: OPERATOR_ROLES,
  },
  {
    label: "In Production",
    path: "/workflow/in-production",
    icon: <IconPlayerPlay size={20} />,
    offset: true,
    badgeKey: "in_production_count",
    roles: OPERATOR_ROLES,
  },
  {
    label: "Completed",
    path: "/workflow/completed",
    icon: <IconCircleCheck size={20} />,
    offset: true,
    badgeKey: "completed_productions",
    roles: OPERATOR_ROLES,
  },
  {
    label: "Report Defects",
    path: "/workflow/defects",
    icon: <IconAlertTriangle size={20} />,
    offset: true,
    badgeKey: "defect_count",
    roles: OPERATOR_ROLES,
  },
  {
    label: "Audit log",
    path: "/workflow/audit",
    icon: <IconHistory size={20} />,
    roles: OPERATOR_ROLES,
  },

  // Non-operator ORDERS & CLIENT section (Managers, Admin, Assistant, Storekeeper)
  {
    type: "group",
    label: "ORDERS & CLIENT",
    roles: ["admin", "assistant", "first_manager", "second_manager", "store_keeper"],
  },
  {
    label: "Job Orders",
    path: "/jobs",
    icon: <IconSubtask size={20} />,
    offset: true,
    roles: ["admin", "assistant", "first_manager", "second_manager"],
  },
  {
    label: "Clients",
    path: "/customers",
    icon: <IconUsersGroup size={20} />,
    offset: true,
    roles: ["admin", "assistant", "first_manager", "second_manager"],
  },
  {
    label: "Design Queue",
    path: "/workflow/design",
    icon: <IconPalette size={20} />,
    offset: true,
    badgeKey: "design_queue",
    roles: ["admin", "assistant", "first_manager", "second_manager"],
  },
  {
    label: "Production Queue",
    path: "/workflow/production",
    icon: <IconPrinter size={20} />,
    offset: true,
    badgeKey: "production_queue",
    roles: ["admin", "assistant", "first_manager", "second_manager", "store_keeper"],
  },
  {
    label: "Completed Productions",
    path: "/workflow/completed",
    icon: <IconCircleCheck size={20} />,
    offset: true,
    badgeKey: "completed_productions",
    roles: ["admin", "assistant", "first_manager", "second_manager"],
  },

  // INVENTORY MGMT section
  {
    type: "group",
    label: "INVENTORY MGMT",
    roles: ["admin", "store_keeper", "second_manager"],
  },
  {
    label: "Machines",
    path: "/machines",
    icon: <IconEngine size={20} />,
    offset: true,
    roles: ["admin", "store_keeper", "second_manager"],
  },
  {
    label: "Stock & Inventory",
    path: "/inventory",
    icon: <IconBuildingStore size={20} />,
    offset: true,
    roles: ["admin", "store_keeper"],
  },
  {
    label: "Pricing & Payment",
    path: "/payment-pricing",
    icon: <IconCash size={20} />,
    offset: true,
    roles: ["admin"],
  },

  // ACCESS CONTROL section
  {
    type: "group",
    label: "ACCESS CONTROL",
    roles: NON_OPERATOR_ROLES.filter((r) => !["designer", "finance"].includes(r)),
  },
  {
    label: "Staff Dashboard",
    icon: <IconUserShield size={20} />,
    offset: true,
    roles: ["admin"],
    dropDown: [
      {
        label: "Finance",
        path: "/staff-dashboards/finance",
        icon: <IconMoneybag size={18} />,
        roles: ["admin"],
      },
      {
        label: "Operator (Printing)",
        path: "/staff-dashboards/print_operator",
        icon: <IconPrinter size={18} />,
        roles: ["admin"],
      },
      {
        label: "Operator (Garment)",
        path: "/staff-dashboards/garment_operator",
        icon: <IconPrinter size={18} />,
        roles: ["admin"],
      },
      {
        label: "Operator (All Floors)",
        path: "/staff-dashboards/operator",
        icon: <IconPlayerPlay size={18} />,
        roles: ["admin"],
      },
      {
        label: "Designer",
        path: "/staff-dashboards/designer",
        icon: <IconPalette size={18} />,
        roles: ["admin"],
      },
      {
        label: "Assistant",
        path: "/staff-dashboards/assistant",
        icon: <IconClipboardCheck size={18} />,
        roles: ["admin"],
      },
      {
        label: "Storekeeper",
        path: "/staff-dashboards/store_keeper",
        icon: <IconBuildingStore size={18} />,
        roles: ["admin"],
      },
    ],
  },
  {
    label: "User",
    path: "/users",
    icon: <IconUsers size={20} />,
    offset: true,
    roles: ["admin", "first_manager", "second_manager"],
  },
  {
    label: "Attendance",
    path: "/attendance",
    icon: <IconFingerprint size={20} />,
    offset: true,
    roles: ["admin"],
  },
  {
    label: "Reports",
    icon: <IconReport size={20} />,
    offset: true,
    dropDown: [
      {
        label: "Finance report",
        path: "/reports/finance",
        icon: <IconMoneybag size={18} />,
        roles: ["admin"],
      },
      {
        label: "Stock Report",
        path: "/reports/stock",
        icon: <IconReport size={18} />,
        roles: ["admin", "store_keeper"],
      },
      {
        label: "Job Report",
        path: "/reports/jobs",
        icon: <IconReport size={18} />,
        roles: ["admin", "assistant", "first_manager", "second_manager"],
      },
      {
        label: "Customer Report",
        path: "/reports/customer",
        icon: <IconReport size={18} />,
        roles: ["admin", "assistant"],
      },
    ],
  },

  // Single Settings link — Settings page already hosts Profile, Notification (Alert), Permissions, Audit Logs & Backup tabs
  {
    label: "Settings",
    path: "/settings",
    icon: <IconSettings size={20} />,
    roles: ALL_ROLES,
  },
];

export default routeList;
