/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react";
import pricingPaymentService from "../../../services/pricingPaymentService";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import { dateText, money } from "./financeUtils";
import { IconChevronLeft, IconChevronRight, IconSearch, IconTrash } from "@tabler/icons-react";
import Loader from "../../../component/Loader/Loader";
import Tooltip from "../../../component/tooltip/Tooltip";
import ConfirmDangerModal from "../../../component/confirmDangerModal/ConfirmDangerModal";
import LockedModal from "../../../component/lockedModal/LockedModal";
import "../../../styles/FormModal.css";
import "./Finance.css";

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50];
const INITIAL_FILTERS = { search: "", category: "", method: "" };
const INITIAL_FORM = {
  category_id: "",
  description: "",
  payment_method: "cash",
  amount: "",
  expense_date: new Date().toISOString().slice(0, 10),
  reference_number: "",
  note: "",
};

function Pagination({ total, page, pageSize, setPage, setPageSize }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pages);
  return (
    <div className="finance-machine-pagination">
      <span className="finance-machine-pagination-info">
        Showing {total ? (safePage - 1) * pageSize + 1 : 0} to {Math.min(safePage * pageSize, total)} of {total} entries
      </span>
      <div className="finance-machine-pagination-controls">
        <button type="button" className="finance-machine-page-btn" onClick={() => setPage(Math.max(1, safePage - 1))} disabled={safePage <= 1} aria-label="Previous page"><IconChevronLeft size={15} /></button>
        {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
          <button key={p} type="button" className={`finance-machine-page-btn ${p === safePage ? "active" : ""}`} onClick={() => setPage(p)}>{p}</button>
        ))}
        <button type="button" className="finance-machine-page-btn" onClick={() => setPage(Math.min(pages, safePage + 1))} disabled={safePage >= pages} aria-label="Next page"><IconChevronRight size={15} /></button>
      </div>
      <select className="finance-machine-page-size" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
        {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size} / page</option>)}
      </select>
    </div>
  );
}

export default function ExpenseHistory({ embedded = false }) {
  const { showToast } = useToast();
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const load = async () => {
    setLoading(true);
    try {
      const [expenseRows, categoryRows] = await Promise.all([
        pricingPaymentService.getExpenses({ limit: 100 }),
        pricingPaymentService.getExpenseCategories({ active_only: true }),
      ]);
      setExpenses(expenseRows);
      setCategories(categoryRows);
    } catch (error) {
      console.error(error);
      showToast("error", getApiErrorMessage(error, "Could not load expense history."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => expenses.filter((item) => {
    const category = String(item.category_name || "").toLowerCase();
    const method = String(item.payment_method || "").toLowerCase();
    const search = String(filters.search || "").trim().toLowerCase();
    const searchable = [item.description, item.reference_number, item.category_name, item.source_type]
      .map((value) => String(value || "").toLowerCase())
      .join(" ");
    return (!search || searchable.includes(search)) &&
      (!filters.category || category === filters.category.toLowerCase()) &&
      (!filters.method || method === filters.method.toLowerCase());
  }), [expenses, filters]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize],
  );

  useEffect(() => {
    setPage((current) => Math.min(current, Math.max(1, Math.ceil(filtered.length / pageSize))));
  }, [filtered.length, pageSize]);

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const submitExpense = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await pricingPaymentService.createExpense({
        category_id: form.category_id,
        description: form.description.trim(),
        payment_method: form.payment_method,
        amount: Number(form.amount),
        expense_date: form.expense_date ? `${form.expense_date}T00:00:00Z` : null,
        reference_number: form.reference_number.trim() || null,
        note: form.note.trim() || null,
      });
      showToast("success", "Expense registered successfully.");
      setShowRegister(false);
      setForm(INITIAL_FORM);
      await load();
      setPage(1);
    } catch (error) {
      showToast("error", getApiErrorMessage(error, "Could not register expense."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className={embedded ? "finance-shell finance-tab-content" : "finance-shell"}>
      {!embedded && <header className="finance-page-head"><div><h1>Expense History</h1></div></header>}

      <section className="finance-table-panel finance-machine-panel">
        <div className="finance-card-head finance-card-head-exact">
          <div>
            <h3>Expense History</h3>
            <p className="finance-card-subtitle">Manual expenses and stock-bought expenses recorded by the system.</p>
          </div>
          <button className="finance-btn" type="button" onClick={() => setShowRegister(true)}>Register Expense</button>
        </div>

        <div className="finance-filter-card finance-machine-filter-card">
          <div className="finance-machine-filter-grid">
            <div className="finance-machine-search-wrap">
              <IconSearch size={16} className="finance-machine-search-icon" />
              <input className="finance-machine-search" placeholder="Search description, category, reference..." value={filters.search} onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }} />
            </div>
            <label className="finance-machine-field">
              <span>Category</span>
              <select value={filters.category} onChange={(e) => { setFilters({ ...filters, category: e.target.value }); setPage(1); }}>
                <option value="">All Categories</option>
                {categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}
              </select>
            </label>
            <label className="finance-machine-field">
              <span>Payment Method</span>
              <select value={filters.method} onChange={(e) => { setFilters({ ...filters, method: e.target.value }); setPage(1); }}>
                <option value="">All Methods</option>
                <option value="cash">Cash</option>
                <option value="transfer">Bank Transfer</option>
                <option value="cheque">Cheque</option>
              </select>
            </label>
            <div className="finance-machine-filter-actions">
              <button type="button" className="finance-machine-reset-btn" onClick={resetFilters}>Clear / Reset</button>
            </div>
          </div>
        </div>

        <div className="finance-table-scroll">
          <table className="finance-machine-table finance-table">
            <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Method</th><th>Amount</th><th>Reference</th><th>Source</th><th>Action</th></tr></thead>
            <tbody>
                {paginated.map((item) => (
                  <tr key={item.id}>
                    <td>{dateText(item.expense_date)}</td>
                    <td>{item.category_name}</td>
                    <td>{item.description}</td>
                    <td>{item.payment_method || "-"}</td>
                    <td>{money(item.amount)}</td>
                    <td>{item.reference_number || "-"}</td>
                    <td>{item.source_type || "-"}</td>
                    <td>
                      <div className="finance-icon-actions">
                        <Tooltip content={item.source_type && item.source_type !== "MANUAL" ? "Auto-generated from stock movement" : "Delete Expense"} position="top">
                          <button
                            type="button"
                            className="finance-icon-btn machine-match finance-icon-btn--danger"
                            disabled={item.source_type && item.source_type !== "MANUAL"}
                            aria-label="Delete Expense"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteTarget({ id: item.id, label: `${item.description} (${money(item.amount)})` });
                            }}
                          >
                            <IconTrash size={15} />
                          </button>
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                ))}
                {!paginated.length && <tr><td colSpan="8" className="finance-empty">No expense records found.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination total={filtered.length} page={safePage} pageSize={pageSize} setPage={setPage} setPageSize={setPageSize} />
        {loading && <Loader />}
      </section>

      <LockedModal isOpen={showRegister} overlayClassName="idme-modal-overlay" containerClassName="idme-modal-container lg">
        <header className="idme-modal-header">
          <div><h2 className="idme-modal-title">Register Expense</h2><p className="idme-modal-subtitle">Payment and Pricing</p></div>
          <button type="button" className="idme-modal-close" aria-label="Close" onClick={() => setShowRegister(false)}>×</button>
        </header>
        <div className="idme-modal-body">
          <form className="idme-modal-form" onSubmit={submitExpense}>
            <div className="idme-modal-row three">
              <label className="idme-modal-field"><span>Category</span><select className="idme-modal-select" required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}><option value="">Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
              <label className="idme-modal-field"><span>Payment Method</span><select className="idme-modal-select" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}><option value="cash">Cash</option><option value="transfer">Bank Transfer</option><option value="cheque">Cheque</option></select></label>
              <label className="idme-modal-field"><span>Amount</span><input className="idme-modal-input" type="number" min="0.01" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
            </div>
            <div className="idme-modal-row three">
              <label className="idme-modal-field"><span>Description</span><input className="idme-modal-input" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
              <label className="idme-modal-field"><span>Expense Date</span><input className="idme-modal-input" type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} /></label>
              <label className="idme-modal-field"><span>Reference</span><input className="idme-modal-input" value={form.reference_number} onChange={(e) => setForm({ ...form, reference_number: e.target.value })} /></label>
            </div>
            <label className="idme-modal-field"><span>Note</span><textarea className="idme-modal-textarea" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
            <footer className="idme-modal-actions"><button type="button" className="idme-modal-btn-secondary" onClick={() => setShowRegister(false)}>Cancel</button><button type="submit" className="idme-modal-btn-primary" disabled={saving}>{saving ? "Saving..." : "Save Expense"}</button></footer>
          </form>
        </div>
      </LockedModal>
      <ConfirmDangerModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Expense Record"
        targetLabel={deleteTarget?.label || ""}
        warningText="This permanently deletes the manual expense entry from financial records."
        requireAcknowledge
        acknowledgeText="I understand this permanently deletes this expense."
        loading={deleteLoading}
        errorMessage={deleteError}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleteLoading(true);
          setDeleteError("");
          try {
            await pricingPaymentService.deleteExpense(deleteTarget.id);
            showToast("success", "Expense deleted.");
            setDeleteTarget(null);
            await load();
          } catch (error) {
            const msg = getApiErrorMessage(error, "Could not delete expense.");
            setDeleteError(msg);
            showToast("error", msg);
          } finally {
            setDeleteLoading(false);
          }
        }}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError("");
        }}
      />
    </main>
  );
}
