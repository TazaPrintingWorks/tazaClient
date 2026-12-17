export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  avatarData?: string | null;
  phone: string | null;
  preferences: {
    language: "EN" | "AM";
    calendarMode: "GREGORIAN" | "ETHIOPIAN";
    fontSize?: "XS" | "SMALL" | "MEDIUM" | "LARGE" | "EXTRA_LARGE" | "HUGE";
    fontFamily?: "INTER" | "PLUS_JAKARTA" | "IBM_PLEX" | "ROBOTO" | "SYSTEM" | "SERIF" | "MONO";
    theme?: "LIGHT" | "WARM" | "SLATE" | "FOREST" | "DARK" | "HIGH_CONTRAST";
  };
  role:
    | "FIRST_MANAGER"
    | "SECOND_MANAGER"
    | "DESIGNER"
    | "ACCOUNTANT"
    | "PRINT_LEAD"
    | "PRINT_OPERATOR"
    | "GARMENT_LEAD"
    | "GARMENT_OPERATOR"
    | "SYSTEM_ADMIN";
  floorScope: "OFFICE" | "PRINTING" | "GARMENT";
  permissions: string[];
}

interface SessionResponse {
  accessToken: string;
  user: SessionUser;
}

interface ApiErrorResponse {
  error?: {
    code?: string;
    message?: string;
  };
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api")
  .replace(/\/+$/, "");

class ApiClient {
  private accessToken: string | null = null;
  private refreshFlight: Promise<SessionResponse | null> | null = null;
  private onSessionExpired: (() => void) | null = null;

  setSessionExpiredHandler(handler: (() => void) | null) {
    this.onSessionExpired = handler;
  }

  clearAccessToken() {
    this.accessToken = null;
  }

  async login(identifier: string, password: string): Promise<SessionUser> {
    const response = await this.send("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, deviceType: "DESKTOP" }),
    });
    if (!response.ok) {
      throw await this.toApiError(response);
    }

    const session = (await response.json()) as SessionResponse;
    this.accessToken = session.accessToken;
    return session.user;
  }

  async restoreSession(): Promise<SessionUser | null> {
    const session = await this.refreshSession();
    return session?.user ?? null;
  }

  async logout(): Promise<void> {
    await this.request<void>("/auth/logout", { method: "POST" });
    this.accessToken = null;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await this.sendAuthorized(path, init);
    if (!response.ok) {
      throw await this.toApiError(response);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  async requestBlob(path: string): Promise<Blob> {
    const response = await this.sendAuthorized(path, { headers: { Accept: "*/*" } });
    if (!response.ok) {
      throw await this.toApiError(response);
    }
    return response.blob();
  }

  /** Opens an authenticated SSE stream and forwards each parsed event to the caller. */
  async streamEvents(
    path: string,
    onEvent: (eventName: string, payload: unknown) => void,
    signal: AbortSignal,
  ): Promise<void> {
    const response = await this.sendAuthorized(path, {
      method: "GET",
      headers: { Accept: "text/event-stream" },
      signal,
    });
    if (!response.ok) throw await this.toApiError(response);
    if (!response.body) {
      throw new ApiError("The notification stream is unavailable.", 503, "STREAM_UNAVAILABLE");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true }).replace(/\r\n/g, "\n");

        // SSE events are separated by a blank line; retain any incomplete block.
        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const lines = block.split("\n");
          let eventName = "message";
          const dataLines: string[] = [];

          for (const line of lines) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
          }

          if (dataLines.length > 0) {
            const rawData = dataLines.join("\n");
            let payload: unknown = rawData;
            try {
              payload = JSON.parse(rawData) as unknown;
            } catch {
              // Keep non-JSON SSE payloads as plain strings.
            }
            onEvent(eventName, payload);
          }
          boundary = buffer.indexOf("\n\n");
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  private async sendAuthorized(path: string, init: RequestInit): Promise<Response> {
    let response = await this.send(path, init, this.accessToken);
    if (response.status === 401 && path !== "/auth/login" && path !== "/auth/refresh") {
      const session = await this.refreshSession();
      if (!session) {
        throw new ApiError("Your session has expired. Please sign in again.", 401, "SESSION_EXPIRED");
      }
      response = await this.send(path, init, session.accessToken);
    }
    return response;
  }

  private async refreshSession(): Promise<SessionResponse | null> {
    if (this.refreshFlight) {
      return this.refreshFlight;
    }

    this.refreshFlight = (async () => {
      const response = await this.send("/auth/refresh", { method: "POST" });
      if (response.status === 401) {
        this.accessToken = null;
        this.onSessionExpired?.();
        return null;
      }
      if (!response.ok) {
        throw await this.toApiError(response);
      }
      const session = (await response.json()) as SessionResponse;
      this.accessToken = session.accessToken;
      return session;
    })();

    try {
      return await this.refreshFlight;
    } finally {
      this.refreshFlight = null;
    }
  }

  private async send(
    path: string,
    init: RequestInit,
    token: string | null = null,
  ): Promise<Response> {
    const headers = new Headers(init.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");
    if (init.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    } else {
      headers.delete("Authorization");
    }

    try {
      return await fetch(`${apiBaseUrl}${path}`, {
        ...init,
        headers,
        credentials: "include",
      });
    } catch {
      throw new ApiError(
        "Cannot connect to the Taza API. Start the server and check its configuration.",
        0,
        "NETWORK_ERROR",
      );
    }
  }

  private async toApiError(response: Response): Promise<ApiError> {
    let payload: ApiErrorResponse | null = null;
    try {
      payload = (await response.json()) as ApiErrorResponse;
    } catch {
      payload = null;
    }
    return new ApiError(
      payload?.error?.message ?? `The API request failed (${response.status}).`,
      response.status,
      payload?.error?.code ?? "API_ERROR",
    );
  }
}

export const apiClient = new ApiClient();

export function inferUploadMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  return "application/octet-stream";
}

export async function uploadBinaryFile<T>(path: string, file: File): Promise<T> {
  return apiClient.request<T>(path, {
    method: "POST",
    headers: {
      "Content-Type": inferUploadMimeType(file),
      "X-File-Name": encodeURIComponent(file.name),
    },
    body: file,
  });
}

export async function openProtectedFile(path: string, filename?: string): Promise<void> {
  const blob = await apiClient.requestBlob(path);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  if (filename) link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface DashboardAttentionItem {
  id: string;
  orderNumber: string;
  clientName: string;
  category: "PRINTING" | "GARMENT" | "MULTI_ITEM";
  status: string;
  deliveryDeadline: string | null;
}

export interface DashboardSummary {
  scope: "MANAGEMENT" | "OPERATIONS" | "DESIGN" | "ACCOUNTING" | "PRINTING" | "GARMENT" | "ADMINISTRATION";
  role: SessionUser["role"];
  generatedAt: string;
  kpis: {
    activeOrders: number;
    pendingApproval: number;
    inProduction: number;
    dueToday: number;
  };
  productionOverview: {
    printing: number;
    garment: number;
    samples: number;
  };
  attention: DashboardAttentionItem[];
  capabilities: {
    orderAttention: boolean;
    inventoryAlerts: boolean;
    productionTickets: boolean;
    receivables: boolean;
  };
  roleData?: {
    designer?: {
      assignedCount: number;
      awaitingApproval: number;
      dueSoon: number;
      orders: Array<{
        id: string;
        orderNumber: string;
        status: string;
        deliveryDeadline: string | null;
        designRevisions: number;
        clientName: string;
      }>;
    };
    floor?: {
      floorScope: "PRINTING" | "GARMENT";
      workspaceMode: "OPERATOR" | "LEAD";
      myTicketCount: number;
      queued: number;
      inProgress: number;
      paused: number;
      completedToday: number;
      tickets: Array<{
        id: string;
        kind: "SAMPLE" | "MASS";
        status: string;
        targetQuantity: string;
        orderNumber: string;
        description: string;
        unit: string;
        pauseReason: string | null;
        deliveryDeadline: string | null;
      }>;
    };
    accounting?: {
      uninvoicedCompletions: number;
      pendingDepositInvoices: number;
      chequesInTransit: number;
      overdueInvoices: number;
      outstandingAmount: number;
    };
    accountingSummary?: { outstandingAmount: number; overdueInvoices: number };
    administration?: {
      totalUsers: number;
      activeUsers: number;
      inactiveUsers: number;
      usersByRole: Array<{ role: string; count: number }>;
    };
    management?: {
      inventoryAlerts: Array<{
        itemName: string;
        unit: string;
        available: string;
        reorderLevel: string;
        locationName: string;
      }>;
      ticketGroups: Array<{ status: string; count: number }>;
    };
    operations?: {
      activeTickets: number;
      pausedTickets: number;
      ticketGroups: Array<{ status: string; count: number }>;
      tickets: Array<{
        id: string;
        kind: "SAMPLE" | "MASS";
        status: string;
        floorScope: "OFFICE" | "PRINTING" | "GARMENT";
        pauseReason: string | null;
        orderNumber: string;
        clientName: string;
        description: string;
        unit: string;
        deliveryDeadline: string | null;
      }>;
    };
  };
}

export interface UserNotification {
  id: string;
  type: string;
  titleEn: string;
  messageEn: string;
  titleAm: string;
  messageAm: string;
  link: string | null;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  data: UserNotification[];
  unreadCount: number;
  pagination: { hasMore: boolean; nextCursor: string | null };
}

export interface InventoryItemData {
  id: string;
  sku: string | null;
  name: string;
  nameAm?: string | null;
  category?: string | null;
  unit: string;
  reorderLevel: string;
  standardCost?: string | null;
}

export interface InventoryLocationData {
  id: string;
  name: string;
  kind: "STORE" | "FLOOR";
  floorScope: "OFFICE" | "PRINTING" | "GARMENT";
}

export interface InventoryBalanceData {
  id: string;
  itemId: string;
  locationId: string;
  onHand: string;
  reserved: string;
  available: string;
  lowStock: boolean;
  updatedAt: string;
  item: InventoryItemData;
  location: InventoryLocationData;
}

export interface InventoryTransferData {
  id: string;
  quantity: string;
  status: "IN_TRANSIT" | "RECEIVED" | "REJECTED";
  notes: string | null;
  decisionNotes?: string | null;
  createdAt: string;
  item: { name: string; unit: string };
  fromLocation: { name: string; floorScope?: string };
  toLocation: { name: string; floorScope?: string };
  requestedBy?: { fullName: string };
}

export interface InventoryRequestData {
  id: string;
  quantity?: string;
  expectedQuantity?: string;
  countedQuantity?: string;
  variance?: string | null;
  reason?: string;
  photoUrl?: string | null;
  photoOriginalName?: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decisionNotes?: string | null;
  createdAt: string;
  item: { name: string; unit: string };
  location: { name: string; floorScope: string };
  requestedBy?: { fullName: string };
  createdBy?: { fullName: string };
}

export interface InventorySupplierData {
  id: string;
  name: string;
  phone: string | null;
  itemsNote: string | null;
}

export interface InventoryMovementData {
  id: string;
  type: string;
  quantity: string;
  unitCost?: string | null;
  reference?: string | null;
  onHandAfter: string;
  reservedAfter: string;
  notes: string | null;
  createdAt: string;
  item: { id?: string; name: string; nameAm?: string | null; unit: string };
  location: { name: string };
  actor: { fullName: string };
  supplier?: { id: string; name: string } | null;
}

export interface InventoryOverviewData {
  items: InventoryItemData[];
  locations: InventoryLocationData[];
  suppliers?: InventorySupplierData[];
  balances: InventoryBalanceData[];
  transfers: InventoryTransferData[];
  damageRequests: InventoryRequestData[];
  stockCounts: InventoryRequestData[];
  movements: InventoryMovementData[];
}

export interface FloorInventoryData {
  items: InventoryItemData[];
  locations: InventoryLocationData[];
  balances: InventoryBalanceData[];
  incomingTransfers: InventoryTransferData[];
}

export interface MassTicketData {
  id: string;
  orderNumber: string;
  status: string;
  floorScope: string;
  targetQuantity: string;
  line: { description: string; itemType: string; quantity: string; unit: string };
  requirements: Array<{
    id: string;
    quantity: string;
    item: Pick<InventoryItemData, "id" | "sku" | "name" | "unit">;
    reservations: Array<{
      id: string;
      locationId: string;
      quantity: string;
      status: "RESERVED" | "ISSUED" | "RELEASED";
    }>;
  }>;
  usageSummary?: Array<{
    itemId: string;
    itemName: string;
    unit: string;
    plannedQuantity: string;
    issuedQuantity: string;
    extraIssuedQuantity: string;
    returnedQuantity: string;
    actualUsedQuantity: string;
    varianceQuantity: string;
  }>;
}

// Workflow values are server-calculated; the browser never submits a target status.
export type OrderWorkflowAction =
  | "mark_quoted"
  | "request_deposit"
  | "queue_design"
  | "assign_designer"
  | "claim_design"
  | "start_design"
  | "request_design_approval"
  | "record_design_decision"
  | "start_sample_production"
  | "request_sample_approval"
  | "record_sample_decision"
  | "prepare_mass_tickets"
  | "skip_sample"
  | "hold"
  | "resume"
  | "cancel";

export interface OrderWorkflowSnapshot {
  currentStatus: string;
  availableActions: Array<{
    action: OrderWorkflowAction;
    requiresNotes: boolean;
    requiresDesigner: boolean;
    requiresChannel?: boolean;
    requiresDecision?: boolean;
  }>;
  blockers: Array<{ code: string; message: string }>;
}

export interface AssignableDesigner {
  id: string;
  fullName: string;
}
