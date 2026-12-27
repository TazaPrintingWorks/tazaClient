import axiosInstance from "../../../api/axiosInstance";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { IconArrowLeft, IconDownload, IconFileInvoice, IconPrinter } from "@tabler/icons-react";
import pricingPaymentService from "../../../services/pricingPaymentService";
import Loader from "../../../component/Loader/Loader";
import PageHeader from "../../../component/pageHeader/PageHeader";
import useInitialPageLoader from "../../../hooks/useInitialPageLoader";
import { getPricingCustomer, getPricingJobDisplay, getPricingJobNumber } from "./financeUtils";
import "./Finance.css";
import { useToast } from "@/hooks/useToast";

export default function InvoiceProforma() {
  const { pricingId } = useParams();
  const [searchParams] = useSearchParams();
  const initialType = String(searchParams.get("type") || "").toLowerCase() === "proforma" ? "Proforma" : "Invoice";
  const [pricing, setPricing] = useState(null);
  const [title, setTitle] = useState(initialType);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [fallbackDate] = useState(() => Date.now());
  const { showToast } = useToast();
  const pagePreloading = useInitialPageLoader();

  useEffect(() => {
    let mounted = true;
    Promise.resolve()
      .then(() => {
        if (mounted) setLoading(true);
        return pricingPaymentService.getPricingById(pricingId);
      })
      .then((record) => mounted && setPricing(record))
      .catch((error) => showToast("error", error.response?.data?.detail || error.message || "Could not load the invoice."))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [pricingId, showToast]);

  const exactMoney = (value) => `ETB ${Number(value ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const totalsMismatch = pricing && Math.abs(Number(pricing.total_amount || 0) - Number(pricing.subtotal || 0) - Number(pricing.vat_amount || 0)) > 0.011;
  useEffect(() => {
    if (totalsMismatch) showToast("error", "Finance data mismatch: stored subtotal plus VAT does not match the total. Please review this invoice.");
  }, [totalsMismatch, showToast]);

  const exportDocument = async(format) => {
    if(!pricing) return;
    if (totalsMismatch) {
      showToast("error", "Invoice amounts are inconsistent. Review the stored pricing record before exporting.");
      return;
    }
    setExporting(true);
    try {
      const result=await axiosInstance.get(`/reports/export/invoice/${pricingId}`,{
        params:{format,document_type:title.toLowerCase()},responseType:"blob"});
      if (!String(result.headers?.["content-type"] || "").includes(format === "pdf" ? "application/pdf" : "spreadsheetml")) {
        throw new Error("The API did not return the expected document. Restart the updated Node backend.");
      }
      const url=URL.createObjectURL(result.data);
      const link=document.createElement("a");link.href=url;
      link.download=`Taza-${title}-${pricing.price_record_number||pricing.id}.${format}`;
      document.body.appendChild(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),3000);
      showToast("success", `${title} ${format.toUpperCase()} exported successfully.`);
    } catch(error) {
      let detail=error.response?.data?.detail;
      if(error.response?.data instanceof Blob)try{detail=JSON.parse(await error.response.data.text()).detail;}catch{/* no JSON response */}
      showToast("error", detail||error.message||"Document export failed");
    } finally {setExporting(false);}
  };

  return (
    <main className="finance-shell finance-document-page page-loader-host">
      {(pagePreloading || loading) && <Loader />}

      <div className="finance-document-toolbar">
        <PageHeader
          title="Invoice / Proforma"
          breadcrumbs={[
            { label: "Home", href: "/dashboard" },
            { label: "Finance", href: "/payment-pricing" },
            "Document",
          ]}
          actions={
            <div className="finance-actions">
              <select className="finance-document-select" value={title} onChange={(e) => setTitle(e.target.value)}>
                <option>Invoice</option>
                <option>Proforma</option>
              </select>
              <button className="finance-btn-secondary" type="button" disabled={!pricing||exporting} onClick={() => exportDocument("pdf")}><IconPrinter size={16} /> Download PDF</button>
              <button className="finance-btn-secondary" type="button" disabled={!pricing||exporting} onClick={() => exportDocument("xlsx")}><IconDownload size={16} /> Export Excel</button>
              <button className="finance-btn-secondary" type="button" disabled={!pricing} onClick={() => window.print()}>Print</button>
              <Link className="finance-btn-secondary" to="/payment-pricing?tab=pricing-payment"><IconArrowLeft size={16} /> Back</Link>
            </div>
          }
        />
      </div>


      {pricing && (
        <section className="finance-document-card finance-print-area">
          <div className="finance-document-topbar">
            <div className="finance-company-brand">
              <img
                src="/assets/taza-logo-black.png"
                alt="Taza Printing Works"
                style={{ height: "42px", width: "auto", mixBlendMode: "multiply" }}
              />
              <div>
                <h2>Taza Printing Works</h2>
                <p>&amp; Printing Materials Supplier Management System</p>
              </div>
            </div>
            <div className="finance-document-badge">
              <IconFileInvoice size={18} />
              <span>{title}</span>
            </div>
          </div>

          <div className="finance-document-meta-grid">
            <div><span>Document No.</span><strong>{pricing.price_record_number || pricing.id}</strong></div>
            <div><span>Job Number</span><strong>{getPricingJobNumber(pricing)}</strong></div>
            <div><span>Job Type / Name</span><strong>{getPricingJobDisplay(pricing)}</strong></div>
            <div><span>Document Date</span><strong>{new Date(pricing.created_at || fallbackDate).toLocaleDateString()}</strong></div>
          </div>

          <div className="finance-document-customer">
            <div>
              <span className="finance-document-section-label">BILL TO</span>
              <h3>{getPricingCustomer(pricing)}</h3>
              <p>Phone: {pricing.customer_phone || "________________"}</p>
              <p>Address: {pricing.customer_address || "________________"}</p>
              <p>TIN: {pricing.customer_tin || "________________"}</p>
            </div>
            <div className="finance-document-company-details">
              <span className="finance-document-section-label">FROM</span>
              <h3>Taza Printing Works</h3>
              <p>TIN: __________________</p>
              <p>Phone: __________________</p>
              <p>Address: __________________</p>
            </div>
          </div>

          <div className="finance-document-table-wrap">
            <table className="finance-table finance-document-table">
              <thead><tr><th>No.</th><th>Description</th><th>Quantity</th><th>Unit</th><th>Unit Price</th><th>Total</th></tr></thead>
              <tbody>
                <tr>
                  <td>01</td>
                  <td><strong>{pricing.description_display || pricing.description || getPricingJobDisplay(pricing)}</strong><small>{pricing.item_display || pricing.item_name || getPricingJobDisplay(pricing)}</small></td>
                  <td>{pricing.quantity}</td>
                  <td>{pricing.price_list_unit || "—"}</td>
                  <td>{exactMoney(pricing.unit_price)}</td>
                  <td>{exactMoney(pricing.subtotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="finance-document-summary-row">
            <div className="finance-document-payment-note">
              <span className="finance-document-section-label">PAYMENT INSTRUCTION</span>
              <p>Bank: {pricing.bank_name || "________________"}</p>
              <p>Account Name: {pricing.payment_account_account_name || pricing.payment_account_name || "Taza Printing Works"}</p>
              <p>Account Number: {pricing.account_number || "________________"}</p>
            </div>
            <div className="finance-document-totals">
              <div><span>Subtotal</span><strong>{exactMoney(pricing.subtotal)}</strong></div>
              <div><span>VAT</span><strong>{exactMoney(pricing.vat_amount)}</strong></div>
              <div className="grand"><span>Grand Total</span><strong>{exactMoney(pricing.total_amount)}</strong></div>
              <div><span>Paid Amount</span><strong>{exactMoney(pricing.paid_amount)}</strong></div>
              <div className="remaining"><span>Remaining Amount</span><strong>{exactMoney(pricing.remaining_amount)}</strong></div>
            </div>
          </div>

          <div className="finance-document-footer">
            <span>Thank you for your business.</span>
            <span>{title} • Taza Printing Works</span>
          </div>
        </section>
      )}
    </main>
  );
}
