/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  fetchJobPriceListAsync,
  invalidateJobPriceList,
} from "@/stateManagement/pricing/pricingSlice";
import pricingPaymentService from "../../../services/pricingPaymentService";
import axiosInstance from "../../../api/axiosInstance";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import { money } from "./financeUtils";
import "../../../styles/FormModal.css";
import "./Finance.css";
import { IconChevronLeft, IconChevronRight, IconEdit, IconHome, IconTrash } from "@tabler/icons-react";
import Loader from "../../../component/Loader/Loader";
import Tooltip from "../../../component/tooltip/Tooltip";
import ConfirmDangerModal from "../../../component/confirmDangerModal/ConfirmDangerModal";
import LockedModal from "../../../component/lockedModal/LockedModal";
import PricingList from "./PricingList";
import ExpenseHistory from "./ExpenseHistory";

const initialPriceForm = {
  item_type: "SERVICE",
  item_name: "",
  linked_job_type: "",
  default_machine_id: "",
  unit: "PCS",
  vat_type: "VAT",
  unit_price: "",
  active: true,
};

const initialAccountForm = {
  name: "",
  method: "cash",
  account_scope: "BOTH",
  account_name: "",
  bank_name: "",
  account_number: "",
  is_default: false,
  active: true,
};

const initialCategoryForm = {
  name: "",
  code: "",
  expense_type: "OPERATING",
  description: "",
  active: true,
};

const closeIcon = "×";

const toPriceForm = (item = {}) => ({
  item_type: item.item_type || "SERVICE",
  item_name: item.item_name || "",
  linked_job_type: item.linked_job_type || "",
  default_machine_id: item.default_machine_id || "",
  unit: item.unit || "PCS",
  vat_type: item.vat_type || "VAT",
  unit_price: item.unit_price ?? "",
  active: item.active ?? true,
});

const toAccountForm = (account = {}) => ({
  name: account.name || "",
  method: account.method || "cash",
  account_scope: account.account_scope || "BOTH",
  account_name: account.account_name || "",
  bank_name: account.bank_name || "",
  account_number: account.account_number || "",
  is_default: account.is_default ?? false,
  active: account.active ?? true,
});

const toCategoryForm = (category = {}) => ({
  name: category.name || "",
  code: category.code || "",
  expense_type: category.expense_type || "OPERATING",
  description: category.description || "",
  active: category.active ?? true,
});

function FinanceSetupModal({
  title,
  subtitle,
  children,
  onClose,
  size = "lg",
}) {
  return (
    <LockedModal
      isOpen
      overlayClassName="idme-modal-overlay"
      containerClassName={`idme-modal-container ${size}`}
      ariaLabelledBy="finance-setup-modal-title"
    >
      <header className="idme-modal-header">
        <div>
          <h2 className="idme-modal-title" id="finance-setup-modal-title">
            {title}
          </h2>
          <p className="idme-modal-subtitle">{subtitle}</p>
        </div>
        <button
          type="button"
          className="idme-modal-close"
          aria-label="Close"
          onClick={onClose}
        >
          {closeIcon}
        </button>
      </header>
      <div className="idme-modal-body">{children}</div>
    </LockedModal>
  );
}

const TABS = [
  { key: "price-lists", label: "Price Lists" },
  { key: "expense-categories", label: "Expense Categories" },
  { key: "expense-history", label: "Expense History" },
  { key: "pricing-payment", label: "Pricing & Payment" },
  { key: "payment-accounts", label: "Payment Accounts" },
];

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50];

function TabPagination({ total, page, pageSize, setPage, setPageSize }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pages);
  const visiblePages = Array.from({ length: pages }, (_, i) => i + 1);
  return (
    <div className="finance-machine-pagination">
      <span className="finance-machine-pagination-info">
        Showing {total ? (safePage - 1) * pageSize + 1 : 0} to {Math.min(safePage * pageSize, total)} of {total} entries
      </span>
      <div className="finance-machine-pagination-controls">
        <button type="button" className="finance-machine-page-btn" onClick={() => setPage(Math.max(1, safePage - 1))} disabled={safePage <= 1} aria-label="Previous page">
          <IconChevronLeft size={15} />
        </button>
        {visiblePages.map((p) => (
          <button key={p} type="button" className={`finance-machine-page-btn ${p === safePage ? "active" : ""}`} onClick={() => setPage(p)}>
            {p}
          </button>
        ))}
        <button type="button" className="finance-machine-page-btn" onClick={() => setPage(Math.min(pages, safePage + 1))} disabled={safePage >= pages} aria-label="Next page">
          <IconChevronRight size={15} />
        </button>
      </div>
      <select className="finance-machine-page-size" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
        {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size} / page</option>)}
      </select>
    </div>
  );
}


export default function FinanceCatalogSetup({ embedded = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [priceForm, setPriceForm] = useState(initialPriceForm);
  const [accountForm, setAccountForm] = useState(initialAccountForm);
  const [categoryForm, setCategoryForm] = useState(initialCategoryForm);
  const [priceList, setPriceList] = useState([]);
  const [machines, setMachines] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeModal, setActiveModal] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.some((tab) => tab.key === searchParams.get("tab"))
    ? searchParams.get("tab")
    : "price-lists";
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [pricePage, setPricePage] = useState(1);
  const [pricePageSize, setPricePageSize] = useState(5);
  const [categoryPage, setCategoryPage] = useState(1);
  const [categoryPageSize, setCategoryPageSize] = useState(5);
  const [accountPage, setAccountPage] = useState(1);
  const [accountPageSize, setAccountPageSize] = useState(5);

  const changeTab = (tab) => {
    setSearchParams({ tab });
  };

  const loadCatalog = async () => {
    setCatalogLoading(true);
    try {
      const [prices, paymentAccounts, expenseCategories] = await Promise.all([
      pricingPaymentService.getPriceList({ active_only: false }),
      pricingPaymentService.getPaymentAccounts({ active_only: false }),
      pricingPaymentService.getExpenseCategories({ active_only: false }),
    ]);
      setPriceList(prices);
      setAccounts(paymentAccounts);
      setCategories(expenseCategories);
      // Machine assignment is optional; load full active catalog for the price setup form.
      try {
        const machineResponse = await axiosInstance.get("/machines/", { params: { page: 1, itemPerPage: 500 } });
        setMachines((machineResponse.data?.list || []).filter(m => !m.soft_deleted));
      } catch {
        setMachines([]); // The price list is still usable without a machine mapping.
      }
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog().catch((error) => {
      console.error(error);
      showToast("error", "Could not load finance setup data.");
    });
  }, [showToast]);

  const closeModal = () => {
    setActiveModal(null);
    setEditingRecord(null);
    setPriceForm(initialPriceForm);
    setAccountForm(initialAccountForm);
    setCategoryForm(initialCategoryForm);
  };

  const openCreateModal = (modalName) => {
    // Finance setup uses the same approved modal layer as Users/Machines/Customers.
    // Only the form placement changed; the SRS payload and calculation logic are untouched.
    setEditingRecord(null);
    setActiveModal(modalName);
    if (modalName === "price") setPriceForm(initialPriceForm);
    if (modalName === "account") setAccountForm(initialAccountForm);
    if (modalName === "category") setCategoryForm(initialCategoryForm);
  };

  const openEditModal = (modalName, record) => {
    // Edit mode reuses the exact create fields so the team has one setup flow per catalog.
    // Update calls go to the existing backend PUT endpoints; no finance logic is duplicated here.
    setEditingRecord(record);
    setActiveModal(modalName);
    if (modalName === "price") setPriceForm(toPriceForm(record));
    if (modalName === "account") setAccountForm(toAccountForm(record));
    if (modalName === "category") setCategoryForm(toCategoryForm(record));
  };

  const submitPrice = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      // SRS implementation note for the team:
      // Price list values are suggestions before job creation. They do not rewrite
      // old job pricing snapshots after a price is changed or replaced.
      const payload = {
        ...priceForm,
        item_type: priceForm.item_type.toUpperCase(),
        linked_job_type: priceForm.linked_job_type || null,
        default_machine_id: priceForm.default_machine_id || null,
        unit: priceForm.unit.toUpperCase(),
        vat_type: priceForm.vat_type.toUpperCase(),
        unit_price: Number(priceForm.unit_price || 0),
      };
      if (editingRecord?.id) {
        await pricingPaymentService.updatePriceListItem(
          editingRecord.id,
          payload,
        );
        showToast("success", "Price list item updated.");
      } else {
        await pricingPaymentService.createPriceList(payload);
        showToast("success", "Price list item registered.");
      }
      closeModal();
      dispatch(invalidateJobPriceList());
      dispatch(fetchJobPriceListAsync({ force: true }));
      await loadCatalog();
    } catch (error) {
      showToast(
        "error",
        getApiErrorMessage(error, "Could not save price list item."),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const submitAccount = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      // Team Note: Name and Method are implementation fields, not user-facing
      // fields. The account identity comes from Account Name / Bank Name, while
      // the backend method is derived as cash or transfer from the entered data.
      const rawMethod = String(
        editingRecord?.method || accountForm.method || "cash",
      ).toLowerCase();
      const derivedMethod =
        rawMethod === "cash"
          ? "cash"
          : rawMethod === "cheque"
            ? "cheque"
            : "transfer";

      const derivedName =
        String(accountForm.name || "").trim() ||
        String(accountForm.account_name || "").trim() ||
        String(accountForm.bank_name || "").trim() ||
        (derivedMethod === "cash" ? "Cash Account" : "Bank Transfer Account");

      const payload = {
        ...accountForm,
        name: derivedName,
        method: derivedMethod,
        account_scope: accountForm.account_scope.toUpperCase(),
        account_name: accountForm.account_name || null,
        bank_name: accountForm.bank_name || null,
        account_number: accountForm.account_number || null,
      };
      if (editingRecord?.id) {
        await pricingPaymentService.updatePaymentAccount(
          editingRecord.id,
          payload,
        );
        showToast("success", "Payment account updated.");
      } else {
        await pricingPaymentService.createPaymentAccount(payload);
        showToast("success", "Payment account registered.");
      }
      closeModal();
      dispatch(invalidateJobPriceList());
      dispatch(fetchJobPriceListAsync({ force: true }));
      await loadCatalog();
    } catch (error) {
      showToast(
        "error",
        getApiErrorMessage(error, "Could not save payment account."),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const submitCategory = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        ...categoryForm,
        code: categoryForm.code || null,
        expense_type: categoryForm.expense_type.toUpperCase(),
        description: categoryForm.description || null,
      };
      if (editingRecord?.id) {
        await pricingPaymentService.updateExpenseCategory(
          editingRecord.id,
          payload,
        );
        showToast("success", "Expense category updated.");
      } else {
        await pricingPaymentService.createExpenseCategory(payload);
        showToast("success", "Expense category registered.");
      }
      closeModal();
      dispatch(invalidateJobPriceList());
      dispatch(fetchJobPriceListAsync({ force: true }));
      await loadCatalog();
    } catch (error) {
      showToast(
        "error",
        getApiErrorMessage(error, "Could not save expense category."),
      );
    } finally {
      setIsSaving(false);
    }
  };


  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const openDeleteModal = (kind, item) => {
    setDeleteError("");
    const label =
      kind === "price"
        ? `${item.item_name} (${money(item.unit_price)})`
        : kind === "category"
          ? `${item.name} (${item.code})`
          : `${item.name} (${item.method})`;
    setDeleteTarget({ kind, id: item.id, label });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      if (deleteTarget.kind === "price") {
        await pricingPaymentService.deletePriceListItem(deleteTarget.id);
        showToast("success", "Price list item deleted.");
      } else if (deleteTarget.kind === "category") {
        await pricingPaymentService.deleteExpenseCategory(deleteTarget.id);
        showToast("success", "Expense category deleted.");
      } else if (deleteTarget.kind === "account") {
        await pricingPaymentService.deletePaymentAccount(deleteTarget.id);
        showToast("success", "Payment account deleted.");
      }
      setDeleteTarget(null);
      if (deleteTarget.kind === "price") {
        dispatch(invalidateJobPriceList());
        dispatch(fetchJobPriceListAsync({ force: true }));
      }
      await loadCatalog();
    } catch (error) {
      const msg = getApiErrorMessage(error, "Could not delete record.");
      setDeleteError(msg);
      showToast("error", msg);
    } finally {
      setDeleteLoading(false);
    }
  };

  useEffect(() => {
    setPricePage((p) => Math.min(p, Math.max(1, Math.ceil(priceList.length / pricePageSize))));
  }, [priceList.length, pricePageSize]);
  useEffect(() => {
    setCategoryPage((p) => Math.min(p, Math.max(1, Math.ceil(categories.length / categoryPageSize))));
  }, [categories.length, categoryPageSize]);
  useEffect(() => {
    setAccountPage((p) => Math.min(p, Math.max(1, Math.ceil(accounts.length / accountPageSize))));
  }, [accounts.length, accountPageSize]);

  const pricePages = Math.max(1, Math.ceil(priceList.length / pricePageSize));
  const categoryPages = Math.max(1, Math.ceil(categories.length / categoryPageSize));
  const accountPages = Math.max(1, Math.ceil(accounts.length / accountPageSize));
  const safePricePage = Math.min(pricePage, pricePages);
  const safeCategoryPage = Math.min(categoryPage, categoryPages);
  const safeAccountPage = Math.min(accountPage, accountPages);
  const paginatedPrices = priceList.slice((safePricePage - 1) * pricePageSize, safePricePage * pricePageSize);
  const paginatedCategories = categories.slice((safeCategoryPage - 1) * categoryPageSize, safeCategoryPage * categoryPageSize);
  const paginatedAccounts = accounts.slice((safeAccountPage - 1) * accountPageSize, safeAccountPage * accountPageSize);

  return (
    <main className="finance-shell page-loader-host">
      {!embedded && (
        <header className="finance-page-head">
          <div>
            <h1>Payment and Pricing</h1>
            <div className="finance-breadcrumb">
              <IconHome size={14} />
              <span
                role="button"
                tabIndex={0}
                style={{ cursor: "pointer" }}
                onClick={() => navigate("/dashboard")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") navigate("/dashboard");
                }}
              >
                Home
              </span>
              <IconChevronRight size={13} />
              <strong className="is-current">Payment and Pricing</strong>
            </div>
          </div>
        </header>
      )}

      <nav className="finance-main-tabs" aria-label="Payment and Pricing sections">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`finance-main-tab ${activeTab === tab.key ? "active" : ""}`}
            onClick={() => changeTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "price-lists" && (
        <section className="finance-table-panel finance-machine-panel">
          <div className="finance-card-head finance-card-head-exact">
            <div>
              <h3>Price Lists</h3>
              <p className="finance-card-subtitle">Service and stock price suggestions used during job creation.</p>
            </div>
            <button className="finance-btn" type="button" onClick={() => openCreateModal("price")}>Add Price</button>
          </div>
          <div className="finance-table-scroll">
            <table className="finance-machine-table finance-table">
              <thead><tr><th>Price Item</th><th>Type</th><th>Unit</th><th>VAT</th><th>Unit Price</th><th>Default Machine</th><th>Action</th></tr></thead>
              <tbody>
                  {paginatedPrices.map((item) => (
                    <tr key={item.id}>
                      <td>{item.item_name}</td><td>{item.item_type}</td><td>{item.unit}</td><td>{item.vat_type}</td><td>{money(item.unit_price)}</td>
                      <td>{machines.find(m => m.id === item.default_machine_id)?.machine_name || (item.default_machine_id ? "Machine unavailable" : "Manual")}</td>
                      <td>
                        <div className="finance-icon-actions">
                          <Tooltip content="Edit price list item" position="top">
                            <button className="finance-icon-btn machine-match" type="button" aria-label="Edit price list item" onClick={() => openEditModal("price", item)}><IconEdit size={15} stroke={2} /></button>
                          </Tooltip>
                          <Tooltip content="Delete price list item" position="top">
                            <button className="finance-icon-btn machine-match finance-icon-btn--danger" type="button" aria-label="Delete price list item" onClick={() => openDeleteModal("price", item)}><IconTrash size={15} stroke={2} /></button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!paginatedPrices.length && <tr><td colSpan="7" className="finance-empty">No price list items found.</td></tr>}
                </tbody>
            </table>
          </div>
          <TabPagination total={priceList.length} page={safePricePage} pageSize={pricePageSize} setPage={setPricePage} setPageSize={setPricePageSize} />
          {catalogLoading && <Loader />}
        </section>
      )}

      {activeTab === "expense-categories" && (
        <section className="finance-table-panel finance-machine-panel">
          <div className="finance-card-head finance-card-head-exact">
            <div><h3>Expense Categories</h3><p className="finance-card-subtitle">Categories used by manual expenses and stock-bought expenses.</p></div>
            <button className="finance-btn" type="button" onClick={() => openCreateModal("category")}>Add Category</button>
          </div>
          <div className="finance-table-scroll">
            <table className="finance-machine-table finance-table">
              <thead><tr><th>Name</th><th>Code</th><th>Type</th><th>Default</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                  {paginatedCategories.map((category) => (
                    <tr key={category.id}>
                      <td>{category.name}</td><td>{category.code}</td><td>{category.expense_type}</td><td>{category.system_default ? "Yes" : "No"}</td><td>{category.active ? "Active" : "Inactive"}</td>
                      <td>
                        <div className="finance-icon-actions">
                          <Tooltip content="Edit expense category" position="top">
                            <button className="finance-icon-btn machine-match" type="button" aria-label="Edit expense category" onClick={() => openEditModal("category", category)}><IconEdit size={15} stroke={2} /></button>
                          </Tooltip>
                          <Tooltip content="Delete expense category" position="top">
                            <button className="finance-icon-btn machine-match finance-icon-btn--danger" type="button" aria-label="Delete expense category" onClick={() => openDeleteModal("category", category)}><IconTrash size={15} stroke={2} /></button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!paginatedCategories.length && <tr><td colSpan="6" className="finance-empty">No expense categories found.</td></tr>}
                </tbody>
            </table>
          </div>
          <TabPagination total={categories.length} page={safeCategoryPage} pageSize={categoryPageSize} setPage={setCategoryPage} setPageSize={setCategoryPageSize} />
          {catalogLoading && <Loader />}
        </section>
      )}

      {activeTab === "expense-history" && <ExpenseHistory embedded />}
      {activeTab === "pricing-payment" && <PricingList embedded />}

      {activeTab === "payment-accounts" && (
        <section className="finance-table-panel finance-machine-panel">
          <div className="finance-card-head finance-card-head-exact">
            <div><h3>Payment Accounts</h3><p className="finance-card-subtitle">Accounts used by job payments and finance records, including VAT/Non-VAT scopes.</p></div>
            <button className="finance-btn" type="button" onClick={() => openCreateModal("account")}>Add Account</button>
          </div>
          <div className="finance-table-scroll">
            <table className="finance-machine-table finance-table">
              <thead><tr><th>Name</th><th>Method</th><th>Scope</th><th>Account Name</th><th>Bank</th><th>Account Number</th><th>Default</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                  {paginatedAccounts.map((account) => (
                    <tr key={account.id}>
                      <td>{account.name}</td><td>{account.method}</td><td>{account.account_scope}</td><td>{account.account_name || "-"}</td><td>{account.bank_name || "-"}</td><td>{account.account_number || "-"}</td><td>{account.is_default ? "Yes" : "No"}</td><td>{account.active ? "Active" : "Inactive"}</td>
                      <td>
                        <div className="finance-icon-actions">
                          <Tooltip content="Edit payment account" position="top">
                            <button className="finance-icon-btn machine-match" type="button" aria-label="Edit payment account" onClick={() => openEditModal("account", account)}><IconEdit size={15} stroke={2} /></button>
                          </Tooltip>
                          <Tooltip content="Delete payment account" position="top">
                            <button className="finance-icon-btn machine-match finance-icon-btn--danger" type="button" aria-label="Delete payment account" onClick={() => openDeleteModal("account", account)}><IconTrash size={15} stroke={2} /></button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!paginatedAccounts.length && <tr><td colSpan="9" className="finance-empty">No payment accounts found.</td></tr>}
                </tbody>
            </table>
          </div>
          <TabPagination total={accounts.length} page={safeAccountPage} pageSize={accountPageSize} setPage={setAccountPage} setPageSize={setAccountPageSize} />
          {catalogLoading && <Loader />}
        </section>
      )}

      {activeModal === "price" && (
        <FinanceSetupModal
          title={editingRecord ? "Edit Price List" : "Register Price List"}
          subtitle="Finance Setup"
          onClose={closeModal}
        >
          <form className="idme-modal-form" onSubmit={submitPrice}>
            <div className="idme-modal-row three">
              <label className="idme-modal-field">
                <span>Item Type</span>
                <select
                  className="idme-modal-select"
                  value={priceForm.item_type}
                  onChange={(e) =>
                    setPriceForm({ ...priceForm, item_type: e.target.value })
                  }
                >
                  <option value="SERVICE">Service</option>
                  <option value="STOCK">Stock</option>
                </select>
              </label>
              <label className="idme-modal-field">
                <span>Item Name</span>
                <input
                  className="idme-modal-input"
                  value={priceForm.item_name}
                  onChange={(e) =>
                    setPriceForm({ ...priceForm, item_name: e.target.value })
                  }
                  required
                />
              </label>
              <label className="idme-modal-field">
                <span>Linked Job Type</span>
                <input
                  className="idme-modal-input"
                  value={priceForm.linked_job_type}
                  onChange={(e) =>
                    setPriceForm({
                      ...priceForm,
                      linked_job_type: e.target.value,
                    })
                  }
                  placeholder="BANNER_PRINTING"
                />
              </label>
            </div>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Default Machine (optional)</span>
                <select className="idme-modal-select"
                  value={priceForm.default_machine_id}
                  onChange={e => setPriceForm(f => ({...f, default_machine_id:e.target.value}))}>
                  <option value="">No default — select manually when creating a job</option>
                  {machines.map(m => <option key={m.id} value={m.id}>
                    {m.machine_name}{m.machine_code ? ` (${m.machine_code})` : ""}
                  </option>)}
                </select>
              </label>
            </div>
            <div className="idme-modal-row three">
              <label className="idme-modal-field">
                <span>Unit</span>
                <input
                  className="idme-modal-input"
                  value={priceForm.unit}
                  onChange={(e) =>
                    setPriceForm({ ...priceForm, unit: e.target.value })
                  }
                  required
                />
              </label>
              <label className="idme-modal-field">
                <span>VAT Type</span>
                <select
                  className="idme-modal-select"
                  value={priceForm.vat_type}
                  onChange={(e) =>
                    setPriceForm({ ...priceForm, vat_type: e.target.value })
                  }
                >
                  <option value="VAT">VAT</option>
                  <option value="NON_VAT">Non-VAT</option>
                </select>
              </label>
              <label className="idme-modal-field">
                <span>Unit Price</span>
                <input
                  className="idme-modal-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={priceForm.unit_price}
                  onChange={(e) =>
                    setPriceForm({ ...priceForm, unit_price: e.target.value })
                  }
                  required
                />
              </label>
            </div>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Status</span>
                <select
                  className="idme-modal-select"
                  value={priceForm.active ? "true" : "false"}
                  onChange={(e) =>
                    setPriceForm({
                      ...priceForm,
                      active: e.target.value === "true",
                    })
                  }
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </label>
            </div>
            <footer className="idme-modal-actions">
              <button
                type="button"
                className="idme-modal-btn-secondary"
                onClick={closeModal}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="idme-modal-btn-primary"
                disabled={isSaving}
              >
                {isSaving
                  ? "Saving..."
                  : editingRecord
                    ? "Update Price"
                    : "Save Price"}
              </button>
            </footer>
          </form>
        </FinanceSetupModal>
      )}

      {activeModal === "account" && (
        <FinanceSetupModal
          title={
            editingRecord ? "Edit Payment Account" : "Register Payment Account"
          }
          subtitle="Finance Setup"
          onClose={closeModal}
        >
          <form className="idme-modal-form" onSubmit={submitAccount}>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>VAT Scope</span>
                <select
                  className="idme-modal-select"
                  value={accountForm.account_scope}
                  onChange={(e) =>
                    setAccountForm({
                      ...accountForm,
                      account_scope: e.target.value,
                    })
                  }
                >
                  <option value="BOTH">Both</option>
                  <option value="VAT">VAT</option>
                  <option value="NON_VAT">Non-VAT</option>
                  <option value="STOCK">Stock</option>
                </select>
              </label>
            </div>
            <div className="idme-modal-row three">
              <label className="idme-modal-field">
                <span>Account Name</span>
                <input
                  className="idme-modal-input"
                  value={accountForm.account_name}
                  onChange={(e) =>
                    setAccountForm({
                      ...accountForm,
                      account_name: e.target.value,
                    })
                  }
                />
              </label>
              <label className="idme-modal-field">
                <span>Bank Name</span>
                <input
                  className="idme-modal-input"
                  value={accountForm.bank_name}
                  onChange={(e) =>
                    setAccountForm({
                      ...accountForm,
                      bank_name: e.target.value,
                    })
                  }
                />
              </label>
              <label className="idme-modal-field">
                <span>Account Number</span>
                <input
                  className="idme-modal-input"
                  value={accountForm.account_number}
                  onChange={(e) =>
                    setAccountForm({
                      ...accountForm,
                      account_number: e.target.value,
                    })
                  }
                />
              </label>
            </div>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Default Account</span>
                <select
                  className="idme-modal-select"
                  value={accountForm.is_default ? "true" : "false"}
                  onChange={(e) =>
                    setAccountForm({
                      ...accountForm,
                      is_default: e.target.value === "true",
                    })
                  }
                >
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              </label>
              <label className="idme-modal-field">
                <span>Status</span>
                <select
                  className="idme-modal-select"
                  value={accountForm.active ? "true" : "false"}
                  onChange={(e) =>
                    setAccountForm({
                      ...accountForm,
                      active: e.target.value === "true",
                    })
                  }
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </label>
            </div>
            <footer className="idme-modal-actions">
              <button
                type="button"
                className="idme-modal-btn-secondary"
                onClick={closeModal}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="idme-modal-btn-primary"
                disabled={isSaving}
              >
                {isSaving
                  ? "Saving..."
                  : editingRecord
                    ? "Update Account"
                    : "Save Account"}
              </button>
            </footer>
          </form>
        </FinanceSetupModal>
      )}

      {activeModal === "category" && (
        <FinanceSetupModal
          title={
            editingRecord
              ? "Edit Expense Category"
              : "Register Expense Category"
          }
          subtitle="Finance Setup"
          onClose={closeModal}
        >
          <form className="idme-modal-form" onSubmit={submitCategory}>
            <div className="idme-modal-row three">
              <label className="idme-modal-field">
                <span>Name</span>
                <input
                  className="idme-modal-input"
                  value={categoryForm.name}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, name: e.target.value })
                  }
                  required
                />
              </label>
              <label className="idme-modal-field">
                <span>Code</span>
                <input
                  className="idme-modal-input"
                  value={categoryForm.code}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, code: e.target.value })
                  }
                  placeholder="Auto from name"
                />
              </label>
              <label className="idme-modal-field">
                <span>Expense Type</span>
                <select
                  className="idme-modal-select"
                  value={categoryForm.expense_type}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      expense_type: e.target.value,
                    })
                  }
                >
                  <option value="OPERATING">Operating</option>
                  <option value="STOCK_BOUGHT">Stock Bought</option>
                  <option value="ADMINISTRATIVE">Administrative</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
            </div>
            <label className="idme-modal-field">
              <span>Description</span>
              <textarea
                className="idme-modal-textarea"
                value={categoryForm.description}
                onChange={(e) =>
                  setCategoryForm({
                    ...categoryForm,
                    description: e.target.value,
                  })
                }
              />
            </label>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Status</span>
                <select
                  className="idme-modal-select"
                  value={categoryForm.active ? "true" : "false"}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      active: e.target.value === "true",
                    })
                  }
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </label>
            </div>
            <footer className="idme-modal-actions">
              <button
                type="button"
                className="idme-modal-btn-secondary"
                onClick={closeModal}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="idme-modal-btn-primary"
                disabled={isSaving}
              >
                {isSaving
                  ? "Saving..."
                  : editingRecord
                    ? "Update Category"
                    : "Save Category"}
              </button>
            </footer>
          </form>
        </FinanceSetupModal>
      )}

      <ConfirmDangerModal
        isOpen={Boolean(deleteTarget)}
        title="Confirm Permanent Deletion"
        targetLabel={deleteTarget?.label || ""}
        warningText="This permanently deletes the selected finance setup record. Records referenced by active job orders, payments, or expenses are protected and must be marked inactive instead."
        impactItems={[
          "Deleted records cannot be recovered.",
          "If historical records depend on this item, deletion will be blocked.",
        ]}
        requireAcknowledge
        acknowledgeText="I understand this permanently deletes the selected item."
        loading={deleteLoading}
        errorMessage={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError("");
        }}
      />
    </main>
  );
}
