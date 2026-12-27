/**
 * Backward-compatible re-export.
 * Customer UI components import this central service path.
 */
export {
  createCustomer,
  deactivateCustomer,
  getCustomerById,
  getCustomers,
  restoreCustomer,
  updateCustomer,
} from "../stateManagement/customers/customerService";

export { default } from "../stateManagement/customers/customerService";
