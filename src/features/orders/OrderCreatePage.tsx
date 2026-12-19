import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { IncompleteActionDialog } from "../../components/ui/IncompleteActionDialog";
import { PageHeader } from "../../components/ui/PageHeader";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { loadActionDraft, removeActionDraft, saveActionDraft } from "../../lib/actionDraftStore";
import { speakActionAlert } from "../../lib/alertAudio";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language, type TranslationKey } from "../../lib/translations";

type OrderCategory = "PRINTING" | "GARMENT" | "MULTI_ITEM";
type LineType = "PRINT" | "GARMENT";
type PaymentTerms = "FULL_UPFRONT" | "DEPOSIT" | "ON_DELIVERY" | "CREDIT";
type DepositGate = "BEFORE_DESIGN" | "BEFORE_PRODUCTION";
type GarmentSize = "S" | "M" | "L" | "XL" | "2XL" | "3XL";
type DimensionUnit = "MM" | "CM" | "M";

interface PrintSpecification {
  type: "PRINT";
  width: string;
  height: string;
  dimensionUnit: DimensionUnit;
  substrate: string;
}

interface GarmentSpecification {
  type: "GARMENT";
  sizeQuantities: Record<GarmentSize, string>;
}

type LineSpecification = PrintSpecification | GarmentSpecification;

const garmentSizes: GarmentSize[] = ["S", "M", "L", "XL", "2XL", "3XL"];
const garmentSizeLabels: Record<GarmentSize, TranslationKey> = {
  S: "sizeS",
  M: "sizeM",
  L: "sizeL",
  XL: "sizeXL",
  "2XL": "size2XL",
  "3XL": "size3XL",
};

function emptySpecification(itemType: LineType): LineSpecification {
  if (itemType === "GARMENT") {
    return {
      type: "GARMENT",
      sizeQuantities: { S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0" },
    };
  }
  return { type: "PRINT", width: "", height: "", dimensionUnit: "CM", substrate: "" };
}

interface ClientOption {
  id: string;
  name: string;
  type: string;
}

interface ClientListResponse {
  data: ClientOption[];
}

interface OrderLineForm {
  itemType: LineType;
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  subtotalAmount: string;
  vatAmount: string;
  withholdingTaxAmount: string;
  specification: LineSpecification;
}

const emptyLine = (itemType: LineType = "PRINT"): OrderLineForm => ({
  itemType,
  description: "",
  quantity: itemType === "GARMENT" ? "0" : "1",
  unit: itemType === "GARMENT" ? "pcs" : "",
  unitPrice: "0.00",
  subtotalAmount: "0.00",
  vatAmount: "0.00",
  withholdingTaxAmount: "0.00",
  specification: emptySpecification(itemType),
});

function computeLineAmounts(
  quantity: string,
  unitPrice: string,
  vatEnabled: boolean,
  whtEnabled: boolean,
) {
  const qty = Math.max(0, Number(quantity || 0));
  const price = Math.max(0, Number(unitPrice || 0));
  const subtotal = qty * price;
  return {
    subtotalAmount: subtotal.toFixed(2),
    ...(vatEnabled ? { vatAmount: (subtotal * 0.15).toFixed(2) } : {}),
    ...(whtEnabled ? { withholdingTaxAmount: (subtotal * 0.02).toFixed(2) } : {}),
  };
}

const ORDER_CREATE_DRAFT_ID = "order-create";

interface OrderCreateDraftPayload {
  step: 1 | 2 | 3 | 4;
  clientId: string;
  title: string;
  priority: "NORMAL" | "HIGH" | "URGENT";
  requiresDesign: boolean;
  sampleRequired: boolean;
  category: OrderCategory;
  paymentTerms: PaymentTerms;
  depositGate: DepositGate;
  deliveryDeadline: string;
  autoVat15: boolean;
  autoWht2: boolean;
  lines: OrderLineForm[];
}

export function OrderCreatePage({ language }: { language: Language }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const text = (key: TranslationKey) => translate(language, key);
  const savedDraft = loadActionDraft<OrderCreateDraftPayload>(user?.id, ORDER_CREATE_DRAFT_ID);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(savedDraft?.data.step ?? 1);
  const [clientId, setClientId] = useState(savedDraft?.data.clientId ?? "");
  const [title, setTitle] = useState(savedDraft?.data.title ?? "");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">(savedDraft?.data.priority ?? "NORMAL");
  const [requiresDesign, setRequiresDesign] = useState(savedDraft?.data.requiresDesign ?? true);
  const [sampleRequired, setSampleRequired] = useState(savedDraft?.data.sampleRequired ?? true);
  const [category, setCategory] = useState<OrderCategory>(savedDraft?.data.category ?? "PRINTING");
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>(savedDraft?.data.paymentTerms ?? "FULL_UPFRONT");
  const [depositGate, setDepositGate] = useState<DepositGate>(savedDraft?.data.depositGate ?? "BEFORE_PRODUCTION");
  const [deliveryDeadline, setDeliveryDeadline] = useState(savedDraft?.data.deliveryDeadline ?? "");
  const [autoVat15, setAutoVat15] = useState(savedDraft?.data.autoVat15 ?? false);
  const [autoWht2, setAutoWht2] = useState(savedDraft?.data.autoWht2 ?? false);
  const [lines, setLines] = useState<OrderLineForm[]>(
    savedDraft?.data.lines?.length ? savedDraft.data.lines : [emptyLine()],
  );
  const [restoredFromQueue, setRestoredFromQueue] = useState(Boolean(savedDraft));
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  useEffect(() => {
    if (!restoredFromQueue) return;
    speakActionAlert(text("incompleteActionRestored"), language);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clientsQuery = useQuery({
    queryKey: ["clients", "order-form"],
    queryFn: () => apiClient.request<ClientListResponse>("/clients?page=1&pageSize=100"),
  });

  const createMutation = useMutation({
    mutationFn: (body: {
      clientId: string;
      title?: string;
      priority: "NORMAL" | "HIGH" | "URGENT";
      requiresDesign: boolean;
      sampleRequired: boolean;
      category: OrderCategory;
      paymentTerms: PaymentTerms;
      depositGate: DepositGate;
      deliveryDeadline?: string;
      lines: OrderLineForm[];
    }) =>
      apiClient.request<{ data: { id: string } }>("/orders", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: ({ data }) => {
      removeActionDraft(user?.id, ORDER_CREATE_DRAFT_ID);
      showSuccessToast(text("toastOrderCreated"));
      navigate(`/orders/${data.id}`, { replace: true });
    },
  });

  function updateLine(index: number, patch: Partial<OrderLineForm>) {
    setLines((current) =>
      current.map((line, lineIndex) => {
        if (lineIndex !== index) return line;
        const merged = {
          ...line,
          ...patch,
          ...(patch.itemType ? { itemType: patch.itemType } : {}),
        };
        if (
          (patch.quantity !== undefined || patch.unitPrice !== undefined) &&
          patch.subtotalAmount === undefined
        ) {
          return {
            ...merged,
            ...computeLineAmounts(merged.quantity, merged.unitPrice, autoVat15, autoWht2),
          };
        }
        return merged;
      }),
    );
  }

  function handleCategoryChange(value: OrderCategory) {
    setCategory(value);
    if (value !== "MULTI_ITEM") {
      const itemType = value === "GARMENT" ? "GARMENT" : "PRINT";
      setLines((current) => current.map((line) => {
        const quantity = itemType === "GARMENT" ? "0" : "1";
        return {
          ...line,
          itemType,
          quantity,
          unit: itemType === "GARMENT" ? "pcs" : "",
          specification: emptySpecification(itemType),
          ...computeLineAmounts(quantity, line.unitPrice, autoVat15, autoWht2),
        };
      }));
    }
  }

  function changeLineType(index: number, itemType: LineType) {
    updateLine(index, {
      itemType,
      quantity: itemType === "GARMENT" ? "0" : "1",
      unit: itemType === "GARMENT" ? "pcs" : "",
      specification: emptySpecification(itemType),
    });
  }

  function updateGarmentSize(index: number, size: GarmentSize, value: string) {
    setLines((current) => current.map((line, lineIndex) => {
      if (lineIndex !== index || line.specification.type !== "GARMENT") return line;
      const sizeQuantities = { ...line.specification.sizeQuantities, [size]: value };
      const quantity = String(
        Object.values(sizeQuantities).reduce((total, count) => total + Math.max(0, Number(count || 0)), 0),
      );
      return {
        ...line,
        quantity,
        specification: { type: "GARMENT", sizeQuantities },
        ...computeLineAmounts(quantity, line.unitPrice, autoVat15, autoWht2),
      };
    }));
  }

  function toggleAutoVat(enabled: boolean) {
    setAutoVat15(enabled);
    setLines((current) =>
      current.map((line) => ({
        ...line,
        vatAmount: enabled ? (Math.max(0, Number(line.subtotalAmount || 0)) * 0.15).toFixed(2) : "0.00",
      })),
    );
  }

  function toggleAutoWht(enabled: boolean) {
    setAutoWht2(enabled);
    setLines((current) =>
      current.map((line) => ({
        ...line,
        withholdingTaxAmount: enabled ? (Math.max(0, Number(line.subtotalAmount || 0)) * 0.02).toFixed(2) : "0.00",
      })),
    );
  }

  function updatePrintSpecification(index: number, patch: Partial<PrintSpecification>) {
    setLines((current) => current.map((line, lineIndex) =>
      lineIndex === index && line.specification.type === "PRINT"
        ? { ...line, specification: { ...line.specification, ...patch } }
        : line,
    ));
  }

  const garmentLineWithoutSizes = lines.some((line) =>
    line.specification.type === "GARMENT" &&
    Object.values(line.specification.sizeQuantities).every((count) => Number(count || 0) === 0),
  );
  const hasIncompleteSpecs = lines.some((line) => {
    if (!line.description.trim() || !line.unit.trim() || Number(line.quantity) <= 0) return true;
    if (line.specification.type === "PRINT") {
      return !line.specification.width || !line.specification.height || !line.specification.substrate.trim();
    }
    return false;
  });

  const step1Valid = Boolean(clientId);
  const step2Valid = !garmentLineWithoutSizes && !hasIncompleteSpecs;

  const subtotalSum = lines.reduce((sum, line) => sum + Number(line.subtotalAmount || 0), 0);
  const vatSum = lines.reduce((sum, line) => sum + Number(line.vatAmount || 0), 0);
  const withholdingSum = lines.reduce((sum, line) => sum + Number(line.withholdingTaxAmount || 0), 0);
  const estimatedTotal = subtotalSum + vatSum - withholdingSum;
  const step3Valid = estimatedTotal >= 0 && lines.every((line) => Number(line.unitPrice || 0) >= 0 && Number(line.subtotalAmount || 0) >= 0);
  const todayAddis = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const deadlineInPast = Boolean(deliveryDeadline && deliveryDeadline < todayAddis);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 4) {
      setStep((current) => (current + 1) as 1 | 2 | 3 | 4);
      return;
    }
    const body = {
      clientId,
      ...(title.trim() ? { title: title.trim() } : {}),
      priority,
      requiresDesign,
      sampleRequired,
      category,
      paymentTerms,
      depositGate,
      ...(deliveryDeadline
        ? { deliveryDeadline: `${deliveryDeadline}T00:00:00.000Z` }
        : {}),
      lines: lines.map((line) => ({
        ...line,
        description: line.description.trim(),
        unit: line.unit.trim(),
      })),
    };
    createMutation.mutate(body);
  }

  const errorMessage = createMutation.error instanceof ApiError
    ? createMutation.error.message
    : createMutation.error
      ? text("apiUnavailable")
      : clientsQuery.error instanceof ApiError
        ? clientsQuery.error.message
        : clientsQuery.error
          ? text("loadFailed")
          : null;

  const selectedClientName = clientsQuery.data?.data.find((c) => c.id === clientId)?.name ?? "—";
  const hasUnsavedProgress = Boolean(
    clientId ||
    title.trim() ||
    deliveryDeadline ||
    lines.some((line) => line.description.trim() || Number(line.unitPrice || 0) > 0),
  );
  const orderSuggestionEn = !step1Valid
    ? "Select a client and category in Step 1 before advancing."
    : !step2Valid
      ? "Enter complete line descriptions, units, dimensions, or garment sizes in Step 2."
      : "Review totals and click Create to submit the job order.";
  const orderSuggestionAm = !step1Valid
    ? "በደረጃ 1 ደንበኛና ምድብ ይምረጡ።"
    : !step2Valid
      ? "በደረጃ 2 የሥራ ዝርዝርና መጠን በሙሉ ያስገቡ።"
      : "ድምሮችን አረጋግጠው የሥራ ትዕዛዙን ይፍጠሩ።";

  function requestLeaveWizard() {
    if (hasUnsavedProgress) {
      setLeaveConfirmOpen(true);
      return;
    }
    navigate("/orders");
  }

  function saveWizardAndLeave() {
    saveActionDraft<OrderCreateDraftPayload>(user?.id, {
      id: ORDER_CREATE_DRAFT_ID,
      kind: "ORDER_CREATE",
      title: `${text("newOrder")}${title.trim() ? ` · ${title.trim()}` : ""}`,
      route: "/orders/new",
      suggestionEn: orderSuggestionEn,
      suggestionAm: orderSuggestionAm,
      data: {
        step,
        clientId,
        title,
        priority,
        requiresDesign,
        sampleRequired,
        category,
        paymentTerms,
        depositGate,
        deliveryDeadline,
        autoVat15,
        autoWht2,
        lines,
      },
    });
    setLeaveConfirmOpen(false);
    showSuccessToast(text("incompleteActionSavedToast"));
    speakActionAlert(text("incompleteActionSavedToast"), language);
    navigate("/orders");
  }

  function discardSavedDraft() {
    removeActionDraft(user?.id, ORDER_CREATE_DRAFT_ID);
    setRestoredFromQueue(false);
    setStep(1);
    setClientId("");
    setTitle("");
    setDeliveryDeadline("");
    setLines([emptyLine()]);
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={text("orders")}
        title={text("newOrder")}
        backTo="/orders"
        backLabel={text("backToOrders")}
      />

      {restoredFromQueue && (
        <div className="pending-draft-bar" role="status">
          <span>
            <strong>{text("incompleteActionRestored")}</strong> ·{" "}
            {language === "am" ? orderSuggestionAm : orderSuggestionEn}
          </span>
          <button type="button" className="secondary-button compact-btn" onClick={discardSavedDraft}>
            {text("incompleteActionDiscardDraft")}
          </button>
        </div>
      )}

      <div className="wizard-steps" role="tablist" aria-label={text("newOrder")}>
        {([
          [1, text("wizardStepBasics"), step1Valid],
          [2, text("wizardStepSpecs"), step2Valid],
          [3, text("wizardStepPricing"), true],
          [4, text("wizardStepReview"), true],
        ] as const).map(([stepNum, label, reachable]) => (
          <button
            key={stepNum}
            type="button"
            className={`wizard-step-btn${step === stepNum ? " active" : step > stepNum ? " done" : ""}`}
            disabled={stepNum > step && ((stepNum >= 2 && !step1Valid) || (stepNum >= 3 && !step2Valid))}
            onClick={() => {
              if (stepNum <= step || reachable) setStep(stepNum);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <form className="page-stack" onSubmit={handleSubmit}>
        {step === 1 && (
          <section className="content-card">
            <div className="card-heading"><h3>{text("wizardStepBasics")}</h3></div>
            <div className="form-grid">
              <label>
                <span>{text("client")} · {text("required")}</span>
                <select
                  required
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                  disabled={clientsQuery.isPending || !clientsQuery.data?.data.length}
                >
                  <option value="">{clientsQuery.isPending ? text("loading") : text("selectClient")}</option>
                  {clientsQuery.data?.data.map((client) => (
                    <option value={client.id} key={client.id}>{client.name} · {client.type}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{text("category")}</span>
                <select value={category} onChange={(event) => handleCategoryChange(event.target.value as OrderCategory)}>
                  <option value="PRINTING">{text("printing")} (2F)</option>
                  <option value="GARMENT">{text("garmentCategory")} (6F)</option>
                  <option value="MULTI_ITEM">{text("multiItem")}</option>
                </select>
              </label>
              <label>
                <span>{text("orderTitleOptional")}</span>
                <input maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
              </label>
              <label>
                <span>{text("orderPriority")}</span>
                <select value={priority} onChange={(event) => setPriority(event.target.value as "NORMAL" | "HIGH" | "URGENT")}>
                  <option value="NORMAL">{text("priorityNormal")}</option>
                  <option value="HIGH">{text("priorityHigh")}</option>
                  <option value="URGENT">{text("priorityUrgent")}</option>
                </select>
              </label>
              <label>
                <span>{text("dueDate")}</span>
                <input type="date" value={deliveryDeadline} onChange={(event) => setDeliveryDeadline(event.target.value)} />
                {deadlineInPast && <small className="form-note">{text("deadlineInPastWarning")}</small>}
              </label>
              <label className="checkbox-field" style={{ alignSelf: "end" }}>
                <input type="checkbox" checked={requiresDesign} onChange={(event) => setRequiresDesign(event.target.checked)} />
                <span>{text("requiresDesignLabel")}</span>
              </label>
              <label className="checkbox-field" style={{ alignSelf: "end" }}>
                <input type="checkbox" checked={sampleRequired} onChange={(event) => setSampleRequired(event.target.checked)} />
                <span>{text("sampleRequiredOption")}</span>
              </label>
            </div>
            {!clientsQuery.isPending && !clientsQuery.error && !clientsQuery.data?.data.length && (
              <p className="form-note">{text("noOrderClients")} <Link to="/clients">{text("newClient")}</Link></p>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="content-card">
            <div className="card-heading">
              <div><h3>{text("wizardStepSpecs")}</h3></div>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setLines((current) => [...current, emptyLine(category === "GARMENT" ? "GARMENT" : "PRINT")])}
              >
                <Plus size={16} />{text("addLine")}
              </button>
            </div>
            <div className="line-items-list">
              {lines.map((line, index) => (
                <div className="line-item-editor" key={index}>
                  <div className="line-editor-title">
                    <strong>{text("lineItems")} {index + 1}</strong>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        className="text-button danger-text"
                        onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}
                      >
                        <Trash2 size={15} />{text("removeLine")}
                      </button>
                    )}
                  </div>
                  <div className="form-grid line-form-grid">
                    {category === "MULTI_ITEM" && (
                      <label>
                        <span>{text("itemType")}</span>
                        <select value={line.itemType} onChange={(event) => changeLineType(index, event.target.value as LineType)}>
                          <option value="PRINT">{text("printing")}</option>
                          <option value="GARMENT">{text("garmentCategory")}</option>
                        </select>
                      </label>
                    )}
                    <label className="line-description">
                      <span>{text("description")} · {text("required")}</span>
                      <input required maxLength={500} value={line.description} onChange={(event) => updateLine(index, { description: event.target.value })} />
                    </label>
                    <label>
                      <span>{text("quantity")} · {text("required")}</span>
                      <input
                        required
                        type="number"
                        min={line.itemType === "GARMENT" ? "1" : "0.001"}
                        step={line.itemType === "GARMENT" ? "1" : "0.001"}
                        value={line.quantity}
                        readOnly={line.itemType === "GARMENT"}
                        onChange={(event) => updateLine(index, { quantity: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>{text("unit")} · {text("required")}</span>
                      <input
                        required
                        maxLength={24}
                        value={line.unit}
                        readOnly={line.itemType === "GARMENT"}
                        onChange={(event) => updateLine(index, { unit: event.target.value })}
                      />
                    </label>
                  </div>
                  {line.specification.type === "PRINT" ? (
                    <fieldset className="specification-section">
                      <legend>{text("printSpecification")}</legend>
                      <div className="form-grid line-form-grid">
                        <label>
                          <span>{text("width")}</span>
                          <input required type="number" min="0.001" step="0.001" value={line.specification.width} onChange={(event) => updatePrintSpecification(index, { width: event.target.value })} />
                        </label>
                        <label>
                          <span>{text("height")}</span>
                          <input required type="number" min="0.001" step="0.001" value={line.specification.height} onChange={(event) => updatePrintSpecification(index, { height: event.target.value })} />
                        </label>
                        <label>
                          <span>{text("dimensionUnit")}</span>
                          <select value={line.specification.dimensionUnit} onChange={(event) => updatePrintSpecification(index, { dimensionUnit: event.target.value as DimensionUnit })}>
                            <option value="MM">mm</option>
                            <option value="CM">cm</option>
                            <option value="M">m</option>
                          </select>
                        </label>
                        <label>
                          <span>{text("substrate")}</span>
                          <input required maxLength={120} value={line.specification.substrate} onChange={(event) => updatePrintSpecification(index, { substrate: event.target.value })} />
                        </label>
                      </div>
                      {Number(line.specification.width) > 0 && Number(line.specification.height) > 0 && (
                        <p className="form-note">
                          {text("printAreaLabel")}: {(Number(line.specification.width) * Number(line.specification.height)).toFixed(2)}{" "}
                          {line.specification.dimensionUnit.toLowerCase()}²
                        </p>
                      )}
                    </fieldset>
                  ) : (
                    <fieldset className="specification-section">
                      <legend>{text("garmentSizeMatrix")}</legend>
                      <div className="garment-size-grid">
                        {garmentSizes.map((size) => (
                          <label key={size}>
                            <span>{text(garmentSizeLabels[size])}</span>
                            <input
                              required
                              type="number"
                              min="0"
                              max="999999"
                              step="1"
                              value={line.specification.type === "GARMENT" ? line.specification.sizeQuantities[size] : "0"}
                              onChange={(event) => updateGarmentSize(index, size, event.target.value)}
                            />
                          </label>
                        ))}
                      </div>
                      <p className="form-note">{text("garmentQuantityHelp")}</p>
                    </fieldset>
                  )}
                </div>
              ))}
            </div>
            {garmentLineWithoutSizes && <p className="form-note" role="status">{text("garmentSizeRequired")}</p>}
          </section>
        )}

        {step === 3 && (
          <section className="content-card">
            <div className="card-heading">
              <div>
                <h3>{text("wizardStepPricing")}</h3>
                <p>{text("autoCalcSubtotalHint")}</p>
              </div>
            </div>
            <div className="form-grid" style={{ marginBottom: "16px" }}>
              <label>
                <span>{text("paymentTerms")}</span>
                <select value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value as PaymentTerms)}>
                  <option value="FULL_UPFRONT">{text("fullUpfront")}</option>
                  <option value="DEPOSIT">{text("deposit")}</option>
                  <option value="ON_DELIVERY">{text("onDelivery")}</option>
                  <option value="CREDIT">{text("credit")}</option>
                </select>
              </label>
              <label>
                <span>{text("depositGate")}</span>
                <select value={depositGate} onChange={(event) => setDepositGate(event.target.value as DepositGate)}>
                  <option value="BEFORE_DESIGN">{text("beforeDesign")}</option>
                  <option value="BEFORE_PRODUCTION">{text("beforeProduction")}</option>
                </select>
              </label>
            </div>
            <div className="tax-toggle-row">
              <label className="checkbox-field">
                <input type="checkbox" checked={autoVat15} onChange={(event) => toggleAutoVat(event.target.checked)} />
                <span>{text("applyVat15")}</span>
              </label>
              <label className="checkbox-field">
                <input type="checkbox" checked={autoWht2} onChange={(event) => toggleAutoWht(event.target.checked)} />
                <span>{text("applyWht2")}</span>
              </label>
            </div>
            <div className="line-items-list">
              {lines.map((line, index) => {
                const lineNet = Number(line.subtotalAmount || 0) + Number(line.vatAmount || 0) - Number(line.withholdingTaxAmount || 0);
                return (
                  <div className="line-item-editor" key={index}>
                    <div className="line-editor-title">
                      <strong>{line.description || `${text("lineItems")} ${index + 1}`} · {line.quantity} {line.unit}</strong>
                      <strong>{lineNet.toFixed(2)} ETB</strong>
                    </div>
                    <div className="form-grid line-form-grid">
                      <label>
                        <span>{text("unitPrice")}</span>
                        <input required type="number" min="0" step="0.01" value={line.unitPrice} onChange={(event) => updateLine(index, { unitPrice: event.target.value })} />
                      </label>
                      <label>
                        <span>{text("subtotal")}</span>
                        <input required type="number" min="0" step="0.01" value={line.subtotalAmount} onChange={(event) => updateLine(index, { subtotalAmount: event.target.value })} />
                      </label>
                      <label>
                        <span>{text("vatAmount")}</span>
                        <input required type="number" min="0" step="0.01" value={line.vatAmount} onChange={(event) => updateLine(index, { vatAmount: event.target.value })} />
                      </label>
                      <label>
                        <span>{text("withholdingAmount")}</span>
                        <input required type="number" min="0" step="0.01" value={line.withholdingTaxAmount} onChange={(event) => updateLine(index, { withholdingTaxAmount: event.target.value })} />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="quotation-totals" style={{ marginTop: "14px" }}>
              <span>{text("subtotal")}: {subtotalSum.toFixed(2)} ETB</span>
              <span>{text("vatAmount")}: {vatSum.toFixed(2)} ETB</span>
              <span>{text("withholdingAmount")}: {withholdingSum.toFixed(2)} ETB</span>
              <strong>{text("total")}: {estimatedTotal.toFixed(2)} ETB</strong>
            </div>
            {!step3Valid && <p className="inline-error" role="alert">{text("negativeTotalError")}</p>}
          </section>
        )}

        {step === 4 && (
          <section className="content-card">
            <div className="card-heading"><h3>{text("wizardStepReview")}</h3></div>
            <dl className="financial-list">
              <div><dt>{text("client")}</dt><dd>{selectedClientName}</dd></div>
              {title.trim() && <div><dt>{text("orderTitleOptional")}</dt><dd>{title.trim()}</dd></div>}
              <div><dt>{text("category")}</dt><dd>{category}</dd></div>
              <div><dt>{text("orderPriority")}</dt><dd>{priority}</dd></div>
              <div><dt>{text("paymentTerms")}</dt><dd>{paymentTerms.replace(/_/g, " ")}</dd></div>
              <div><dt>{text("depositGate")}</dt><dd>{depositGate.replace(/_/g, " ")}</dd></div>
              <div><dt>{text("lineItems")}</dt><dd>{lines.length}</dd></div>
              <div><dt>{text("subtotal")}</dt><dd>{subtotalSum.toFixed(2)} ETB</dd></div>
              <div><dt>{text("vatAmount")}</dt><dd>{vatSum.toFixed(2)} ETB</dd></div>
              <div><dt>{text("withholdingAmount")}</dt><dd>{withholdingSum.toFixed(2)} ETB</dd></div>
              <div><dt>{text("total")}</dt><dd>{estimatedTotal.toFixed(2)} ETB</dd></div>
            </dl>
          </section>
        )}

        {errorMessage && <p className="inline-error" role="alert">{errorMessage}</p>}

        <div className="form-actions">
          {step === 1 ? (
            <button type="button" className="secondary-button" onClick={requestLeaveWizard}>{text("cancel")}</button>
          ) : (
            <button type="button" className="secondary-button" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}>
              {text("prevStepBtn")}
            </button>
          )}
          {step < 4 ? (
            <button
              type="button"
              className="primary-button"
              disabled={(step === 1 && !step1Valid) || (step === 2 && !step2Valid) || (step === 3 && !step3Valid)}
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
            >
              {text("nextStepBtn")}
            </button>
          ) : (
            <button className="primary-button" type="submit" disabled={createMutation.isPending || !step1Valid || !step2Valid || !step3Valid}>
              {createMutation.isPending ? text("creating") : text("create")}
            </button>
          )}
        </div>
      </form>

      <IncompleteActionDialog
        open={leaveConfirmOpen}
        language={language}
        actionTitle={text("newOrder")}
        suggestion={language === "am" ? orderSuggestionAm : orderSuggestionEn}
        onContinue={() => setLeaveConfirmOpen(false)}
        onSaveAndLeave={saveWizardAndLeave}
      />
    </div>
  );
}
