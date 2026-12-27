import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import pricingPaymentService from "../../../services/pricingPaymentService";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import "../../../styles/FormModal.css";
import "./Finance.css";

const methods = ["cash", "cheque", "transfer"];

export default function RegisterExpense({ onSaved, onClose } = {}) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category_id: "",
    description: "",
    amount: "",
    payment_method: "cash",
    expense_date: new Date().toISOString().slice(0, 16),
    reference_number: "",
    note: "",
  });

  useEffect(() => {
    pricingPaymentService
      .getExpenseCategories({ active_only: true })
      .then(setCategories)
      .catch((error) => showToast("error", getApiErrorMessage(error, "Could not load expense categories.")));
  }, [showToast]);

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    const amount = Number(form.amount);
    if (!form.category_id) return showToast("error", "Select an expense category.");
    if (!form.description.trim()) return showToast("error", "Enter an expense description.");
    if (!Number.isFinite(amount) || amount <= 0) return showToast("error", "Expense amount must be greater than zero.");

    setSaving(true);
    try {
      await pricingPaymentService.createExpense({
        category_id: form.category_id,
        description: form.description.trim(),
        amount,
        payment_method: form.payment_method || null,
        expense_date: form.expense_date ? new Date(form.expense_date).toISOString() : null,
        reference_number: form.reference_number.trim() || null,
        note: form.note.trim() || null,
      });
      showToast("success", "Expense registered successfully.");
      if (onSaved) {
        await onSaved();
      } else {
        navigate("/payment-pricing?tab=expense-history", { replace: true });
      }
    } catch (error) {
      console.error(error);
      showToast("error", getApiErrorMessage(error, "Expense registration failed."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="idme-modal-overlay" role="presentation">
      <form className="idme-modal-container lg" role="dialog" aria-modal="true" onSubmit={submit}>
        <header className="idme-modal-header">
          <div><h2 className="idme-modal-title">Register Expense</h2><p className="idme-modal-subtitle">Finance Management</p></div>
          <button type="button" className="idme-modal-close" onClick={() => (onClose ? onClose() : navigate(-1))} aria-label="Close">×</button>
        </header>
        <div className="idme-modal-body">
          <div className="idme-modal-form">
            <section className="idme-modal-section">
              <h3 className="idme-modal-section-title">Expense Information</h3>
              <div className="idme-modal-row">
                <label className="idme-modal-field"><span>Expense Category</span><select className="idme-modal-select" value={form.category_id} onChange={(e) => update("category_id", e.target.value)}><option value="">Select category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                <label className="idme-modal-field"><span>Amount</span><input className="idme-modal-input" type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => update("amount", e.target.value)} placeholder="0.00" /></label>
              </div>
              <div className="idme-modal-row three">
                <label className="idme-modal-field"><span>Payment Method</span><select className="idme-modal-select" value={form.payment_method} onChange={(e) => update("payment_method", e.target.value)}>{methods.map((m) => <option key={m} value={m}>{m}</option>)}</select></label>
                <label className="idme-modal-field"><span>Expense Date</span><input className="idme-modal-input" type="datetime-local" value={form.expense_date} onChange={(e) => update("expense_date", e.target.value)} /></label>
                <label className="idme-modal-field"><span>Reference / Receipt</span><input className="idme-modal-input" value={form.reference_number} onChange={(e) => update("reference_number", e.target.value)} placeholder="Optional" /></label>
              </div>
              <label className="idme-modal-field"><span>Description</span><input className="idme-modal-input" value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="What was this expense for?" /></label>
              <label className="idme-modal-field"><span>Note</span><textarea className="idme-modal-textarea" value={form.note} onChange={(e) => update("note", e.target.value)} placeholder="Optional note" /></label>
            </section>
            <footer className="idme-modal-actions"><button type="button" className="idme-modal-btn-secondary" onClick={() => (onClose ? onClose() : navigate("/payment-pricing?tab=expense-history"))}>Cancel</button><button className="idme-modal-btn-primary" disabled={saving} type="submit">{saving ? "Saving..." : "Register Expense"}</button></footer>
          </div>
        </div>
      </form>
    </div>
  );
}
