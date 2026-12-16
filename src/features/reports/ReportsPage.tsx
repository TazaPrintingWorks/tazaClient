import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";

interface ReportPeriod {
  from: string;
  to: string;
}

interface OperationsReport {
  period: ReportPeriod & { timeZone: string };
  totalOrders: number;
  ordersByCategory: Array<{ category: string; count: number }>;
  ordersByStatus: Array<{ status: string; count: number }>;
  productionByFloorAndStatus: Array<{
    floorScope: string;
    status: string;
    count: number;
  }>;
}

interface FinancialReport {
  invoicesByKind: Array<{ kind: string; count: number; amount: string }>;
  invoicesIssued: { count: number; amount: string };
  paymentsByMethod: Array<{ method: string; count: number; amount: string }>;
  paymentsReceived: { count: number; amount: string };
  paymentReversals: { count: number; amount: string };
  netPayments: string;
}

interface ReportResponse<T> {
  data: T;
}

function getAddisDateInput() {
  const dateParts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(dateParts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(value: string, days: number) {
  return new Date(Date.parse(`${value}T00:00:00.000Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function displayLabel(value: string) {
  return value.toLowerCase().split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export function ReportsPage({ language }: { language: Language }) {
  const { user } = useSession();
  const today = getAddisDateInput();
  const [dateFrom, setDateFrom] = useState(() => shiftDate(today, -30));
  const [dateTo, setDateTo] = useState(today);
  const [period, setPeriod] = useState<ReportPeriod>(() => ({
    from: shiftDate(today, -30),
    to: today,
  }));
  const [dateError, setDateError] = useState(false);
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const canReadFinancial = user?.permissions.includes("orders:read:financial") ?? false;
  const query = new URLSearchParams({ from: period.from, to: period.to }).toString();
  const operationsQuery = useQuery({
    queryKey: ["reports", "operations", user?.id, period],
    queryFn: () => apiClient.request<ReportResponse<OperationsReport>>(
      `/reports/operations?${query}`,
    ),
  });
  const financialQuery = useQuery({
    queryKey: ["reports", "financial", user?.id, period],
    queryFn: () => apiClient.request<ReportResponse<FinancialReport>>(
      `/reports/financial?${query}`,
    ),
    enabled: canReadFinancial,
  });
  const operations = operationsQuery.data?.data;
  const financial = financialQuery.data?.data;
  const ticketCount = operations?.productionByFloorAndStatus.reduce(
    (total, row) => total + row.count,
    0,
  ) ?? 0;
  const numberFormatter = new Intl.NumberFormat(language === "am" ? "am-ET" : "en-ET");
  const currencyFormatter = new Intl.NumberFormat(language === "am" ? "am-ET" : "en-ET", {
    style: "currency",
    currency: "ETB",
    minimumFractionDigits: 2,
  });

  function applyDates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rangeDays = (Date.parse(`${dateTo}T00:00:00.000Z`) -
      Date.parse(`${dateFrom}T00:00:00.000Z`)) / 86_400_000 + 1;
    if (!dateFrom || !dateTo || dateFrom > dateTo || rangeDays > 366) {
      setDateError(true);
      return;
    }
    setDateError(false);
    setPeriod({ from: dateFrom, to: dateTo });
  }

  function downloadCsv() {
    if (!operations || (canReadFinancial && !financial)) return;
    const rows: string[][] = [
      [text("reports"), `${period.from} - ${period.to}`],
      [],
      [text("operationalReport")],
      [text("reportCategory"), text("reportCount")],
      ...operations.ordersByCategory.map((row) => [displayLabel(row.category), String(row.count)]),
      [],
      [text("ordersByStatus")],
      [text("status"), text("reportCount")],
      ...operations.ordersByStatus.map((row) => [displayLabel(row.status), String(row.count)]),
      [],
      [text("productionByFloor")],
      [text("reportFloor"), text("status"), text("reportCount")],
      ...operations.productionByFloorAndStatus.map((row) => [
        displayLabel(row.floorScope),
        displayLabel(row.status),
        String(row.count),
      ]),
    ];
    if (financial) {
      rows.push(
        [],
        [text("financialReport")],
        [text("invoicesIssued")],
        [text("reportType"), text("reportCount"), text("reportAmount")],
        ...financial.invoicesByKind.map((row) => [
          displayLabel(row.kind),
          String(row.count),
          row.amount,
        ]),
        [],
        [text("paymentsReceived")],
        [text("paymentMethod"), text("reportCount"), text("reportAmount")],
        ...financial.paymentsByMethod.map((row) => [
          displayLabel(row.method),
          String(row.count),
          row.amount,
        ]),
        [],
        [text("invoicesIssued"), String(financial.invoicesIssued.count), financial.invoicesIssued.amount],
        [text("paymentsReceived"), String(financial.paymentsReceived.count), financial.paymentsReceived.amount],
        [text("paymentReversals"), String(financial.paymentReversals.count), financial.paymentReversals.amount],
        [text("netPayments"), "", financial.netPayments],
      );
    }
    const csv = rows
      .map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const file = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `taza-report-${period.from}-to-${period.to}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <div className="page-stack reports-page">
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("operations")}</p>
          <h2>{text("reports")}</h2>
          <p>{text("reportsDescription")}</p>
        </div>
      </div>

      <form className="report-filter-form" onSubmit={applyDates}>
        <label>
          <span>{text("reportFrom")}</span>
          <input
            type="date"
            required
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
          />
        </label>
        <label>
          <span>{text("reportTo")}</span>
          <input
            type="date"
            required
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
          />
        </label>
        <button className="primary-button" type="submit">{text("applyReport")}</button>
        <button
          className="secondary-button report-export-button"
          type="button"
          disabled={
            !operations ||
            operationsQuery.isPending ||
            financialQuery.isPending ||
            (canReadFinancial && !financial)
          }
          onClick={downloadCsv}
        >
          <Download size={15} aria-hidden="true" />
          {text("exportCsv")}
        </button>
      </form>

      {dateError && <p className="report-error" role="alert">{text("invalidReportDates")}</p>}

      {operationsQuery.isPending ? (
        <section className="content-card state-message" role="status">{text("loading")}</section>
      ) : operationsQuery.error ? (
        <section className="content-card state-message state-error" role="alert">
          <p>{getErrorMessage(operationsQuery.error, text("loadFailed"))}</p>
          <button className="secondary-button" type="button" onClick={() => void operationsQuery.refetch()}>
            {text("retry")}
          </button>
        </section>
      ) : operations ? (
        <>
          <section className="report-summary-grid" aria-label={text("operationalReport")}>
            <article className="report-summary-card">
              <span>{text("totalOrders")}</span>
              <strong>{numberFormatter.format(operations.totalOrders)}</strong>
            </article>
            <article className="report-summary-card">
              <span>{text("totalTickets")}</span>
              <strong>{numberFormatter.format(ticketCount)}</strong>
            </article>
          </section>

          <section className="report-section">
            <h3>{text("operationalReport")}</h3>
            <div className="report-tables">
              <ReportTable
                title={text("ordersByCategory")}
                headers={[text("reportCategory"), text("reportCount")]}
                rows={operations.ordersByCategory.map((row) => [
                  displayLabel(row.category),
                  numberFormatter.format(row.count),
                ])}
                emptyLabel={text("noReportData")}
              />
              <ReportTable
                title={text("ordersByStatus")}
                headers={[text("status"), text("reportCount")]}
                rows={operations.ordersByStatus.map((row) => [
                  displayLabel(row.status),
                  numberFormatter.format(row.count),
                ])}
                emptyLabel={text("noReportData")}
              />
            </div>
            <ReportTable
              title={text("productionByFloor")}
              headers={[text("reportFloor"), text("status"), text("reportCount")]}
              rows={operations.productionByFloorAndStatus.map((row) => [
                displayLabel(row.floorScope),
                displayLabel(row.status),
                numberFormatter.format(row.count),
              ])}
              emptyLabel={text("noReportData")}
            />
          </section>

          {canReadFinancial && (
            <section className="report-section">
              <h3>{text("financialReport")}</h3>
              {financialQuery.isPending ? (
                <section className="content-card state-message" role="status">{text("loading")}</section>
              ) : financialQuery.error || !financial ? (
                <section className="content-card state-message state-error" role="alert">
                  <p>{getErrorMessage(financialQuery.error, text("loadFailed"))}</p>
                  <button className="secondary-button" type="button" onClick={() => void financialQuery.refetch()}>
                    {text("retry")}
                  </button>
                </section>
              ) : (
                <>
                  <div className="report-summary-grid report-financial-summary">
                    <ReportSummary label={text("invoicesIssued")} value={currencyFormatter.format(Number(financial.invoicesIssued.amount))} />
                    <ReportSummary label={text("paymentsReceived")} value={currencyFormatter.format(Number(financial.paymentsReceived.amount))} />
                    <ReportSummary label={text("paymentReversals")} value={currencyFormatter.format(Number(financial.paymentReversals.amount))} />
                    <ReportSummary label={text("netPayments")} value={currencyFormatter.format(Number(financial.netPayments))} />
                  </div>
                  <div className="report-tables">
                    <ReportTable
                      title={text("invoicesIssued")}
                      headers={[text("reportType"), text("reportCount"), text("reportAmount")]}
                      rows={financial.invoicesByKind.map((row) => [
                        displayLabel(row.kind),
                        numberFormatter.format(row.count),
                        currencyFormatter.format(Number(row.amount)),
                      ])}
                      emptyLabel={text("noReportData")}
                    />
                    <ReportTable
                      title={text("paymentsReceived")}
                      headers={[text("paymentMethod"), text("reportCount"), text("reportAmount")]}
                      rows={financial.paymentsByMethod.map((row) => [
                        displayLabel(row.method),
                        numberFormatter.format(row.count),
                        currencyFormatter.format(Number(row.amount)),
                      ])}
                      emptyLabel={text("noReportData")}
                    />
                  </div>
                </>
              )}
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}

function ReportSummary({ label, value }: { label: string; value: string }) {
  return (
    <article className="report-summary-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function ReportTable({
  title,
  headers,
  rows,
  emptyLabel,
}: {
  title: string;
  headers: string[];
  rows: string[][];
  emptyLabel: string;
}) {
  return (
    <section className="content-card report-table-card">
      <h4>{title}</h4>
      {rows.length === 0 ? (
        <p className="report-empty">{emptyLabel}</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${title}-${index}`}>
                  {row.map((cell, cellIndex) => <td key={`${index}-${cellIndex}`}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
