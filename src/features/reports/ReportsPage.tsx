import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSession } from "../../auth/SessionContext";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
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
  revisions?: {
    orderCount: number;
    designRevisions: number;
    sampleRevisions: number;
  };
  outputByFloor?: Array<{
    floorScope: string;
    goodQuantity: string;
    scrapQuantity: string;
  }>;
  stockSummary?: Array<{
    locationName: string;
    floorScope: string;
    itemCount: number;
    totalOnHand: string;
    lowStockCount: number;
  }>;
  phaseTurnaroundHours?: {
    designAvgHours: number;
    sampleAvgHours: number;
    productionAvgHours: number;
    totalCycleAvgHours: number;
  };
  damageSummary?: Array<{
    status: string;
    count: number;
    totalQuantity: string;
  }>;
  materialVariance?: Array<{
    orderNumber: string;
    itemName: string;
    unit: string;
    plannedQuantity: string;
    actualUsedQuantity: string;
    varianceQuantity: string;
  }>;
}

interface FinancialReport {
  invoicesByKind: Array<{ kind: string; count: number; amount: string }>;
  invoicesIssued: { count: number; amount: string };
  paymentsByMethod: Array<{ method: string; count: number; amount: string }>;
  paymentsReceived: { count: number; amount: string };
  paymentReversals: { count: number; amount: string };
  netPayments: string;
  salesByCategory?: Array<{ category: string; orderCount: number; totalAmount: string }>;
  salesByClient?: Array<{ clientId: string; clientName: string; orderCount: number; totalAmount: string }>;
  agedReceivables?: {
    current: string;
    days31To60: string;
    days61To90: string;
    over90: string;
  };
  stockValuation?: Array<{
    itemId: string;
    sku: string | null;
    itemName: string;
    unit: string;
    onHand: string;
    averageUnitCost: string;
    totalValue: string;
  }>;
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
  const [activeReport, setActiveReport] = useState<"summary" | "production" | "materials" | "financial">("summary");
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
    if (operations.outputByFloor?.length) {
      rows.push(
        [],
        [text("productionOutputSummary")],
        [text("reportFloor"), text("goodOutputTotal"), text("scrapOutputTotal")],
        ...operations.outputByFloor.map((row) => [
          displayLabel(row.floorScope),
          row.goodQuantity,
          row.scrapQuantity,
        ]),
      );
    }
    if (operations.stockSummary?.length) {
      rows.push(
        [],
        [text("stockValuationByLocation")],
        [text("location"), text("reportFloor"), text("reportCount"), text("stockOnHand"), text("lowStock")],
        ...operations.stockSummary.map((row) => [
          row.locationName,
          displayLabel(row.floorScope),
          String(row.itemCount),
          row.totalOnHand,
          String(row.lowStockCount),
        ]),
      );
    }
    if (operations.phaseTurnaroundHours) {
      rows.push(
        [],
        [text("phaseTurnaroundTitle")],
        [text("designTurnaround"), operations.phaseTurnaroundHours.designAvgHours.toFixed(1)],
        [text("sampleTurnaround"), operations.phaseTurnaroundHours.sampleAvgHours.toFixed(1)],
        [text("productionTurnaround"), operations.phaseTurnaroundHours.productionAvgHours.toFixed(1)],
        [text("totalCycleTurnaround"), operations.phaseTurnaroundHours.totalCycleAvgHours.toFixed(1)],
      );
    }
    if (operations.damageSummary?.length) {
      rows.push(
        [],
        [text("damageSummaryTitle")],
        [text("status"), text("reportCount"), text("quantity")],
        ...operations.damageSummary.map((row) => [
          displayLabel(row.status),
          String(row.count),
          row.totalQuantity,
        ]),
      );
    }
    if (operations.materialVariance?.length) {
      rows.push(
        [],
        [text("materialVarianceTitle")],
        [text("orderNumber"), text("material"), text("plannedQty"), text("actualUsedQty"), text("varianceQty")],
        ...operations.materialVariance.map((row) => [
          row.orderNumber,
          row.itemName,
          `${row.plannedQuantity} ${row.unit}`,
          `${row.actualUsedQuantity} ${row.unit}`,
          `${row.varianceQuantity} ${row.unit}`,
        ]),
      );
    }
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
      if (financial.salesByCategory?.length) {
        rows.push(
          [],
          [text("salesByCategory")],
          [text("reportCategory"), text("reportCount"), text("reportAmount")],
          ...financial.salesByCategory.map((row) => [
            displayLabel(row.category),
            String(row.orderCount),
            row.totalAmount,
          ]),
        );
      }
      if (financial.salesByClient?.length) {
        rows.push(
          [],
          [text("salesByClient")],
          [text("client"), text("reportCount"), text("reportAmount")],
          ...financial.salesByClient.map((row) => [
            row.clientName,
            String(row.orderCount),
            row.totalAmount,
          ]),
        );
      }
      if (financial.agedReceivables) {
        rows.push(
          [],
          [text("agedReceivables")],
          [text("agingCurrent"), financial.agedReceivables.current],
          [text("aging31To60"), financial.agedReceivables.days31To60],
          [text("aging61To90"), financial.agedReceivables.days61To90],
          [text("agingOver90"), financial.agedReceivables.over90],
        );
      }
      if (financial.stockValuation?.length) {
        rows.push(
          [],
          [text("stockValuationTitle")],
          [text("material"), text("stockOnHand"), text("averageUnitCost"), text("totalValue")],
          ...financial.stockValuation.map((row) => [
            row.itemName,
            `${row.onHand} ${row.unit}`,
            row.averageUnitCost,
            row.totalValue,
          ]),
        );
      }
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

  async function downloadExcel() {
    const query = new URLSearchParams({ from: period.from, to: period.to }).toString();
    const blob = await apiClient.requestBlob(`/reports/export.xlsx?${query}`);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `taza-report-${period.from}-to-${period.to}.xlsx`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <div className="page-stack reports-page">
      <PageHeader
        eyebrow={text("operations")}
        title={text("reports")}
        subtitle={text("reportsDescription")}
      />

      <div className="order-section-tabs" role="tablist" aria-label={text("reportPickerLabel")}>
        <button
          type="button"
          role="tab"
          aria-selected={activeReport === "summary"}
          className={`order-section-tab${activeReport === "summary" ? " active" : ""}`}
          onClick={() => setActiveReport("summary")}
        >
          {text("operationalReport")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeReport === "production"}
          className={`order-section-tab${activeReport === "production" ? " active" : ""}`}
          onClick={() => setActiveReport("production")}
        >
          {text("productionByFloor")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeReport === "materials"}
          className={`order-section-tab${activeReport === "materials" ? " active" : ""}`}
          onClick={() => setActiveReport("materials")}
        >
          {text("inventoryTitle")}
        </button>
        {canReadFinancial && (
          <button
            type="button"
            role="tab"
            aria-selected={activeReport === "financial"}
            className={`order-section-tab${activeReport === "financial" ? " active" : ""}`}
            onClick={() => setActiveReport("financial")}
          >
            {text("financialReport")}
          </button>
        )}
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
        <button
          className="secondary-button report-export-button"
          type="button"
          disabled={!operations || operationsQuery.isPending}
          onClick={() => void downloadExcel()}
        >
          <Download size={15} aria-hidden="true" />
          {text("exportExcel")}
        </button>
        <button
          className="secondary-button"
          type="button"
          disabled={!operations}
          onClick={() => window.print()}
        >
          <Printer size={15} aria-hidden="true" />
          {text("printReportPdf")}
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
          {activeReport === "summary" && (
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
                {operations.revisions && (
                  <>
                    <article className="report-summary-card">
                      <span>{text("designRevisions")}</span>
                      <strong>{numberFormatter.format(operations.revisions.designRevisions)}</strong>
                    </article>
                    <article className="report-summary-card">
                      <span>{text("sampleRevisions")}</span>
                      <strong>{numberFormatter.format(operations.revisions.sampleRevisions)}</strong>
                    </article>
                  </>
                )}
              </section>

              {operations.phaseTurnaroundHours && (
                <section className="report-section">
                  <h3>{text("phaseTurnaroundTitle")}</h3>
                  <div className="report-summary-grid">
                    <ReportSummary
                      label={text("designTurnaround")}
                      value={`${operations.phaseTurnaroundHours.designAvgHours.toFixed(1)} h`}
                    />
                    <ReportSummary
                      label={text("sampleTurnaround")}
                      value={`${operations.phaseTurnaroundHours.sampleAvgHours.toFixed(1)} h`}
                    />
                    <ReportSummary
                      label={text("productionTurnaround")}
                      value={`${operations.phaseTurnaroundHours.productionAvgHours.toFixed(1)} h`}
                    />
                    <ReportSummary
                      label={text("totalCycleTurnaround")}
                      value={`${operations.phaseTurnaroundHours.totalCycleAvgHours.toFixed(1)} h`}
                    />
                  </div>
                </section>
              )}

              <section className="report-section">
                <div className="report-tables">
                  <ReportTable
                    language={language}
                    title={text("ordersByCategory")}
                    headers={[text("reportCategory"), text("reportCount")]}
                    rows={operations.ordersByCategory.map((row) => [
                      displayLabel(row.category),
                      numberFormatter.format(row.count),
                    ])}
                    emptyLabel={text("noReportData")}
                  />
                  <ReportTable
                    language={language}
                    title={text("ordersByStatus")}
                    headers={[text("status"), text("reportCount")]}
                    rows={operations.ordersByStatus.map((row) => [
                      displayLabel(row.status),
                      numberFormatter.format(row.count),
                    ])}
                    emptyLabel={text("noReportData")}
                  />
                </div>
              </section>
            </>
          )}

          {activeReport === "production" && (
            <section className="report-section">
              <div className="report-tables">
                <ReportTable
                    language={language}
                  title={text("productionByFloor")}
                  headers={[text("reportFloor"), text("status"), text("reportCount")]}
                  rows={operations.productionByFloorAndStatus.map((row) => [
                    displayLabel(row.floorScope),
                    displayLabel(row.status),
                    numberFormatter.format(row.count),
                  ])}
                  emptyLabel={text("noReportData")}
                />
                {operations.outputByFloor && (
                  <ReportTable
                    language={language}
                    title={text("productionOutputSummary")}
                    headers={[text("reportFloor"), text("goodOutputTotal"), text("scrapOutputTotal")]}
                    rows={operations.outputByFloor.map((row) => [
                      displayLabel(row.floorScope),
                      row.goodQuantity,
                      row.scrapQuantity,
                    ])}
                    emptyLabel={text("noReportData")}
                  />
                )}
              </div>
            </section>
          )}

          {activeReport === "materials" && (
            <section className="report-section">
              {operations.stockSummary && (
                <ReportTable
                    language={language}
                  title={text("stockValuationByLocation")}
                  headers={[text("location"), text("reportFloor"), text("reportCount"), text("stockOnHand"), text("lowStock")]}
                  rows={operations.stockSummary.map((row) => [
                    row.locationName,
                    displayLabel(row.floorScope),
                    numberFormatter.format(row.itemCount),
                    row.totalOnHand,
                    numberFormatter.format(row.lowStockCount),
                  ])}
                  emptyLabel={text("noReportData")}
                />
              )}
              {(operations.damageSummary || operations.materialVariance) && (
                <div className="report-tables">
                  {operations.damageSummary && (
                    <ReportTable
                    language={language}
                      title={text("damageSummaryTitle")}
                      headers={[text("status"), text("reportCount"), text("quantity")]}
                      rows={operations.damageSummary.map((row) => [
                        displayLabel(row.status),
                        numberFormatter.format(row.count),
                        row.totalQuantity,
                      ])}
                      emptyLabel={text("noReportData")}
                    />
                  )}
                  {operations.materialVariance && (
                    <ReportTable
                    language={language}
                      title={text("materialVarianceTitle")}
                      headers={[text("orderNumber"), text("material"), text("plannedQty"), text("actualUsedQty"), text("varianceQty")]}
                      rows={operations.materialVariance.map((row) => [
                        row.orderNumber,
                        row.itemName,
                        `${row.plannedQuantity} ${row.unit}`,
                        `${row.actualUsedQuantity} ${row.unit}`,
                        `${row.varianceQuantity} ${row.unit}`,
                      ])}
                      emptyLabel={text("noReportData")}
                    />
                  )}
                </div>
              )}
            </section>
          )}

          {activeReport === "financial" && canReadFinancial && (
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
                  {financial.agedReceivables && (
                    <div className="report-summary-grid report-financial-summary">
                      <ReportSummary label={text("agingCurrent")} value={currencyFormatter.format(Number(financial.agedReceivables.current))} />
                      <ReportSummary label={text("aging31To60")} value={currencyFormatter.format(Number(financial.agedReceivables.days31To60))} />
                      <ReportSummary label={text("aging61To90")} value={currencyFormatter.format(Number(financial.agedReceivables.days61To90))} />
                      <ReportSummary label={text("agingOver90")} value={currencyFormatter.format(Number(financial.agedReceivables.over90))} />
                    </div>
                  )}
                  <div className="report-tables">
                    <ReportTable
                    language={language}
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
                    language={language}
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
                  <div className="report-tables">
                    {financial.salesByCategory && (
                      <ReportTable
                    language={language}
                        title={text("salesByCategory")}
                        headers={[text("reportCategory"), text("reportCount"), text("reportAmount")]}
                        rows={financial.salesByCategory.map((row) => [
                          displayLabel(row.category),
                          numberFormatter.format(row.orderCount),
                          currencyFormatter.format(Number(row.totalAmount)),
                        ])}
                        emptyLabel={text("noReportData")}
                      />
                    )}
                    {financial.salesByClient && (
                      <ReportTable
                    language={language}
                        title={text("salesByClient")}
                        headers={[text("client"), text("reportCount"), text("reportAmount")]}
                        rows={financial.salesByClient.map((row) => [
                          row.clientName,
                          numberFormatter.format(row.orderCount),
                          currencyFormatter.format(Number(row.totalAmount)),
                        ])}
                        emptyLabel={text("noReportData")}
                      />
                    )}
                    {financial.stockValuation && (
                      <ReportTable
                    language={language}
                        title={text("stockValuationTitle")}
                        headers={[text("material"), text("stockOnHand"), text("averageUnitCost"), text("totalValue")]}
                        rows={financial.stockValuation.map((row) => [
                          row.itemName,
                          `${row.onHand} ${row.unit}`,
                          currencyFormatter.format(Number(row.averageUnitCost)),
                          currencyFormatter.format(Number(row.totalValue)),
                        ])}
                        emptyLabel={text("noReportData")}
                      />
                    )}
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
  language = "en",
  title,
  headers,
  rows,
  emptyLabel,
}: {
  language?: Language;
  title: string;
  headers: string[];
  rows: string[][];
  emptyLabel: string;
}) {
  const { page, setPage, totalPages, pagedItems } = usePagination(rows, 10, title);
  return (
    <section className="content-card report-table-card">
      <h4>{title}</h4>
      {rows.length === 0 ? (
        <p className="report-empty">{emptyLabel}</p>
      ) : (
        <>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr>
              </thead>
              <tbody>
                {pagedItems.map((row, index) => (
                  <tr key={`${title}-${index}`}>
                    {row.map((cell, cellIndex) => <td key={`${index}-${cellIndex}`}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </section>
  );
}
