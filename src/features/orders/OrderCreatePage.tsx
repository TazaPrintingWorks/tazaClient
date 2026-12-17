import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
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

export function OrderCreatePage({ language }: { language: Language }) {
  const navigate = useNavigate();
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const [clientId, setClientId] = useState("");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [sampleRequired, setSampleRequired] = useState(true);
  const [category, setCategory] = useState<OrderCategory>("PRINTING");
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>("FULL_UPFRONT");
  const [depositGate, setDepositGate] = useState<DepositGate>("BEFORE_PRODUCTION");
  const [deliveryDeadline, setDeliveryDeadline] = useState("");
  const [lines, setLines] = useState<OrderLineForm[]>([emptyLine()]);

  const clientsQuery = useQuery({
    queryKey: ["clients", "order-form"],
    queryFn: () => apiClient.request<ClientListResponse>("/clients?page=1&pageSize=100"),
  });

  const createMutation = useMutation({
    mutationFn: (body: {
      clientId: string;
      title?: string;
      priority: "NORMAL" | "HIGH" | "URGENT";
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
    onSuccess: ({ data }) => navigate(`/orders/${data.id}`, { replace: true }),
  });

  function updateLine(index: number, patch: Partial<OrderLineForm>) {
    setLines((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index
          ? {
              ...line,
              ...patch,
              ...(patch.itemType ? { itemType: patch.itemType } : {}),
            }
          : line,
      ),
    );
  }

  function handleCategoryChange(value: OrderCategory) {
    setCategory(value);
    if (value !== "MULTI_ITEM") {
      const itemType = value === "GARMENT" ? "GARMENT" : "PRINT";
      setLines((current) => current.map((line) => ({
        ...line,
        itemType,
        quantity: itemType === "GARMENT" ? "0" : "1",
        unit: itemType === "GARMENT" ? "pcs" : "",
        specification: emptySpecification(itemType),
      })));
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
      const quantity = Object.values(sizeQuantities)
        .reduce((total, count) => total + Number(count || 0), 0);
      return {
        ...line,
        quantity: String(quantity),
        specification: { type: "GARMENT", sizeQuantities },
      };
    }));
  }

  function updatePrintSpecification(index: number, patch: Partial<PrintSpecification>) {
    setLines((current) => current.map((line, lineIndex) =>
      lineIndex === index && line.specification.type === "PRINT"
        ? { ...line, specification: { ...line.specification, ...patch } }
        : line,
    ));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = {
      clientId,
      ...(title.trim() ? { title: title.trim() } : {}),
      priority,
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
  const garmentLineWithoutSizes = lines.some((line) =>
    line.specification.type === "GARMENT" &&
    Object.values(line.specification.sizeQuantities).every((count) => Number(count || 0) === 0),
  );

  return (
    <div className="page-stack">
      <div className="page-heading-row">
        <div>
          <Link className="back-link" to="/orders"><ArrowLeft size={16} />{text("backToOrders")}</Link>
          <h2>{text("newOrder")}</h2>
        </div>
      </div>
      <form className="page-stack" onSubmit={handleSubmit}>
        <section className="content-card">
          <div className="card-heading"><h3>{text("client")}</h3></div>
          <div className="form-grid">
            <label>
              <span>{text("client")}</span>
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
                <option value="PRINTING">{text("printing")}</option>
                <option value="GARMENT">{text("garmentCategory")}</option>
                <option value="MULTI_ITEM">{text("multiItem")}</option>
              </select>
            </label>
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
            <label>
              <span>{text("dueDate")}</span>
              <input type="date" value={deliveryDeadline} onChange={(event) => setDeliveryDeadline(event.target.value)} />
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
            <label className="checkbox-field" style={{ alignSelf: "end" }}>
              <input type="checkbox" checked={sampleRequired} onChange={(event) => setSampleRequired(event.target.checked)} />
              <span>{text("sampleRequiredOption")}</span>
            </label>
          </div>
        </section>

        <section className="content-card">
          <div className="card-heading">
            <div><h3>{text("lineItems")}</h3><p>{text("manualTaxNote")}</p></div>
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
                    <span>{text("description")}</span>
                    <input required maxLength={500} value={line.description} onChange={(event) => updateLine(index, { description: event.target.value })} />
                  </label>
                  <label>
                    <span>{text("quantity")}</span>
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
                    <span>{text("unit")}</span>
                    <input
                      required
                      maxLength={24}
                      value={line.unit}
                      readOnly={line.itemType === "GARMENT"}
                      onChange={(event) => updateLine(index, { unit: event.target.value })}
                    />
                  </label>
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
          {errorMessage && <p className="inline-error" role="alert">{errorMessage}</p>}
          {!clientsQuery.isPending && !clientsQuery.error && !clientsQuery.data?.data.length && (
            <p className="form-note">{text("noOrderClients")} <Link to="/clients">{text("newClient")}</Link></p>
          )}
          {garmentLineWithoutSizes && <p className="form-note" role="status">{text("garmentSizeRequired")}</p>}
          <div className="form-actions">
            <Link className="secondary-button" to="/orders">{text("cancel")}</Link>
            <button className="primary-button" type="submit" disabled={createMutation.isPending || clientsQuery.isPending || !clientId || garmentLineWithoutSizes}>
              {createMutation.isPending ? text("creating") : text("create")}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
