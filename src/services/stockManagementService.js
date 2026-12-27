import axiosInstance from "@/api/axiosInstance";
import STOCK from "@/constants/stockEndpoints";
import jobService from "@/services/jobService";

const getStockItems = (params = {}) =>
  axiosInstance.get(STOCK.ITEMS.LIST, { params }).then((res) => res.data);

const createStockItem = (payload) =>
  axiosInstance.post(STOCK.ITEMS.CREATE, payload).then((res) => res.data);

const getStockItem = (id) =>
  axiosInstance.get(STOCK.ITEMS.DETAIL(id)).then((res) => res.data);

const updateStockItem = (id, payload) =>
  axiosInstance.patch(STOCK.ITEMS.UPDATE(id), payload).then((res) => res.data);

const deleteStockItem = (id) =>
  axiosInstance.delete(STOCK.ITEMS.DELETE(id)).then((res) => res.data);

const getStockItemMovements = (id, params = {}) =>
  axiosInstance
    .get(STOCK.ITEMS.MOVEMENTS(id), { params })
    .then((res) => res.data);

const getStockCategories = (includeInactive = true) =>
  axiosInstance
    .get(STOCK.CATEGORIES.LIST, {
      params: { include_inactive: includeInactive },
    })
    .then((res) => res.data);

const createStockCategory = (payload) =>
  axiosInstance.post(STOCK.CATEGORIES.CREATE, payload).then((res) => res.data);

const updateStockCategory = (id, payload) =>
  axiosInstance
    .patch(STOCK.CATEGORIES.UPDATE(id), payload)
    .then((res) => res.data);

const deactivateStockCategory = (id) =>
  axiosInstance.patch(STOCK.CATEGORIES.DEACTIVATE(id)).then((res) => res.data);

const registerStockIn = (payload) =>
  axiosInstance.post(STOCK.MOVEMENTS.STOCK_IN, payload).then((res) => res.data);

const registerStockOut = (payload) =>
  axiosInstance
    .post(STOCK.MOVEMENTS.STOCK_OUT, payload)
    .then((res) => res.data);

const registerAdjustment = (payload) =>
  axiosInstance
    .post(STOCK.MOVEMENTS.ADJUSTMENT, payload)
    .then((res) => res.data);

const updateStockMovement = (id, payload) =>
  axiosInstance
    .patch(STOCK.MOVEMENTS.UPDATE(id), payload)
    .then((res) => res.data);

const deleteStockMovement = (id) =>
  axiosInstance
    .delete(STOCK.MOVEMENTS.DELETE(id))
    .then((res) => res.data);

const getMovementHistory = (params = {}) =>
  axiosInstance
    .get(STOCK.MOVEMENTS.HISTORY, { params })
    .then((res) => res.data);

const getPurposeSuggestions = () =>
  axiosInstance
    .get(STOCK.MOVEMENTS.PURPOSE_SUGGESTIONS)
    .then((res) => res.data);

const getJobOrderSuggestions = (limit = 50) => jobService.getJobs({ limit });

const getDashboardCards = () =>
  axiosInstance.get(STOCK.DASHBOARD.CARDS).then((res) => res.data);

const getLowStockAlerts = () =>
  axiosInstance.get(STOCK.DASHBOARD.LOW_STOCK).then((res) => res.data);

const getRecentMovements = (limit = 10) =>
  axiosInstance
    .get(STOCK.DASHBOARD.RECENT_MOVEMENTS, { params: { limit } })
    .then((res) => res.data);

const stockManagementService = {
  getStockItems,
  createStockItem,
  getStockItem,
  updateStockItem,
  deleteStockItem,
  getStockItemMovements,
  getStockCategories,
  createStockCategory,
  updateStockCategory,
  deactivateStockCategory,
  registerStockIn,
  registerStockOut,
  registerAdjustment,
  updateStockMovement,
  deleteStockMovement,
  getMovementHistory,
  getPurposeSuggestions,
  getJobOrderSuggestions,
  getDashboardCards,
  getLowStockAlerts,
  getRecentMovements,
};

export default stockManagementService;
