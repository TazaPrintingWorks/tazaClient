/**
 * Temporary local fallback data for IDMP-82.
 * The component tries the backend first through stockCategoryService. These
 * records are only used when the stock category API is not available yet so
 * frontend work can continue without blocking the UI task.
 */
export const STOCK_CATEGORY_STORAGE_KEY = "idmp_stock_categories";

export const stockCategorySeedData = [
  {
    id: "CAT-001",
    category_name: "Printing Material",
    description: "Main printing materials used for customer jobs.",
    status: "ACTIVE",
    item_count: 18,
    created_at: "2026-05-18T08:00:00Z",
    updated_at: "2026-05-18T08:00:00Z",
  },
  {
    id: "CAT-002",
    category_name: "Ink",
    description: "Ink, toner, and cartridge related stock items.",
    status: "ACTIVE",
    item_count: 11,
    created_at: "2026-05-18T08:05:00Z",
    updated_at: "2026-05-18T08:05:00Z",
  },
  {
    id: "CAT-003",
    category_name: "Paper",
    description: "Paper, sticker, board, and sheet materials.",
    status: "ACTIVE",
    item_count: 23,
    created_at: "2026-05-18T08:10:00Z",
    updated_at: "2026-05-18T08:10:00Z",
  },
  {
    id: "CAT-004",
    category_name: "Finishing",
    description: "Lamination, binding, cutting, and finishing materials.",
    status: "ACTIVE",
    item_count: 9,
    created_at: "2026-05-18T08:15:00Z",
    updated_at: "2026-05-18T08:15:00Z",
  },
  {
    id: "CAT-005",
    category_name: "Spare Parts",
    description: "Machine spare parts and technical maintenance stock.",
    status: "ACTIVE",
    item_count: 7,
    created_at: "2026-05-18T08:20:00Z",
    updated_at: "2026-05-18T08:20:00Z",
  },
  {
    id: "CAT-006",
    category_name: "Office Supply",
    description: "Internal office supply materials.",
    status: "INACTIVE",
    item_count: 3,
    created_at: "2026-05-18T08:25:00Z",
    updated_at: "2026-05-18T08:25:00Z",
  },
];
