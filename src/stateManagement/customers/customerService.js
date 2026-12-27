import axiosInstance from "../../api/axiosInstance";
import ENDPOINTS from "../../constants/endpoints";

const unwrap = (response) => response.data;

const customerService = {
  async getCustomers(params = {}) {
    const response = await axiosInstance.get(ENDPOINTS.CUSTOMERS.LIST, {
      params,
    });
    return unwrap(response);
  },

  async getCustomerById(id) {
    const response = await axiosInstance.get(ENDPOINTS.CUSTOMERS.GET_BY_ID(id));
    return unwrap(response);
  },

  async createCustomer(payload) {
    const response = await axiosInstance.post(
      ENDPOINTS.CUSTOMERS.CREATE,
      payload,
    );
    return unwrap(response);
  },

  async updateCustomer(id, payload) {
    const response = await axiosInstance.put(
      ENDPOINTS.CUSTOMERS.UPDATE(id),
      payload,
    );
    return unwrap(response);
  },

  async deactivateCustomer(id) {
    const response = await axiosInstance.patch(
      ENDPOINTS.CUSTOMERS.DEACTIVATE(id),
    );
    return unwrap(response);
  },

  async restoreCustomer(id) {
    if (ENDPOINTS.CUSTOMERS.RESTORE) {
      const response = await axiosInstance.patch(
        ENDPOINTS.CUSTOMERS.RESTORE(id),
      );
      return unwrap(response);
    }

    const response = await axiosInstance.put(ENDPOINTS.CUSTOMERS.UPDATE(id), {
      is_active: true,
      status: "active",
    });
    return unwrap(response);
  },

  async deleteCustomer(id) {
    const response = await axiosInstance.delete(
      ENDPOINTS.CUSTOMERS.DELETE(id),
    );
    return unwrap(response);
  },
};

export const getCustomers = customerService.getCustomers;
export const getCustomerById = customerService.getCustomerById;
export const createCustomer = customerService.createCustomer;
export const updateCustomer = customerService.updateCustomer;
export const deactivateCustomer = customerService.deactivateCustomer;
export const restoreCustomer = customerService.restoreCustomer;
export const deleteCustomer = customerService.deleteCustomer;

export default customerService;
