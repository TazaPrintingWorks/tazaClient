import {
  STOCK_CATEGORY_STORAGE_KEY,
  stockCategorySeedData,
} from "../data/stockCategorySeedData";
import { normalizeCategory } from "../../../../utils/stockCategoryUtils";

/**
 * Local storage fallback for the IDMP-82 frontend task.
 * It is used only when backend stock category APIs are not available yet.
 */
export const loadLocalCategories = () => {
  try {
    const saved = localStorage.getItem(STOCK_CATEGORY_STORAGE_KEY);
    if (!saved) return stockCategorySeedData.map(normalizeCategory);
    return JSON.parse(saved).map(normalizeCategory);
  } catch (error) {
    console.warn("Failed to load local stock categories", error);
    return stockCategorySeedData.map(normalizeCategory);
  }
};

export const saveLocalCategories = (categories) => {
  localStorage.setItem(STOCK_CATEGORY_STORAGE_KEY, JSON.stringify(categories));
};
