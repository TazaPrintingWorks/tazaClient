import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import pricingPaymentService from "../../../services/pricingPaymentService";
import { money, summarizePricing, toNumber } from "./financeUtils";
import "./Finance.css";

export default function FinanceReport() {
  const navigate = useNavigate();
  const [pricing, setPricing] = useState([]);
  const [payments, setPayments] = useState([]);
  useEffect(() => {
    pricingPaymentService
      .getPricing({ limit: 100 })
      .then(setPricing)
      .catch(console.error);
    pricingPaymentService
      .getAllPayments({ limit: 100 })
      .then(setPayments)
      .catch(console.error);
  }, []);
  const summary = useMemo(() => summarizePricing(pricing), [pricing]);
  const paid = useMemo(
    () => pricing.reduce((sum, item) => sum + toNumber(item.paid_amount), 0),
    [pricing],
  );
  return (
    <main className="finance-shell">
      <header className="finance-page-head">
        <div>
          <h1>Finance Report</h1>
          <div className="finance-breadcrumb">Home › Finance › Report</div>
        </div>
      </header>
      <section className="finance-card-grid">
        <article
          className="finance-stat-card finance-stat-card--clickable"
          role="button"
          tabIndex={0}
          onClick={() => navigate("/payment-pricing?tab=pricing-payment")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/payment-pricing?tab=pricing-payment");
            }
          }}
        >
          <span>
            <span className="finance-stat-label">Expected Income</span>
            <strong className="finance-stat-value">
              {money(summary.expectedIncome)}
            </strong>
          </span>
        </article>
        <article
          className="finance-stat-card finance-stat-card--clickable"
          role="button"
          tabIndex={0}
          onClick={() => navigate("/payment-pricing?tab=pricing-payment")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/payment-pricing?tab=pricing-payment");
            }
          }}
        >
          <span>
            <span className="finance-stat-label">Received Income</span>
            <strong className="finance-stat-value">{money(paid)}</strong>
          </span>
        </article>
        <article
          className="finance-stat-card finance-stat-card--clickable"
          role="button"
          tabIndex={0}
          onClick={() => navigate("/payment-pricing?tab=pricing-payment")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/payment-pricing?tab=pricing-payment");
            }
          }}
        >
          <span>
            <span className="finance-stat-label">Remaining Balance</span>
            <strong className="finance-stat-value">
              {money(summary.remainingBalance)}
            </strong>
          </span>
        </article>
        <article
          className="finance-stat-card finance-stat-card--clickable"
          role="button"
          tabIndex={0}
          onClick={() => navigate("/payment-pricing?tab=pricing-payment")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/payment-pricing?tab=pricing-payment");
            }
          }}
        >
          <span>
            <span className="finance-stat-label">Payment Records</span>
            <strong className="finance-stat-value">{payments.length}</strong>
          </span>
        </article>
      </section>
      <div className="finance-message info">
        Full expense, liability, tax reality and profit reports require backend
        finance-report APIs. This page summarizes currently available
        pricing/payment data.
      </div>
    </main>
  );
}
