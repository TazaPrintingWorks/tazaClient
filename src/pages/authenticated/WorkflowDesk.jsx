import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Activity, AlertTriangle, ArrowRight, BellRing, CheckCircle2, Clock3, FileCheck2,
  Factory, PackageCheck, RefreshCw, Search, ShieldCheck, Truck,
  Wallet, Wrench, XCircle, ClipboardList, Boxes, CircleDollarSign,
} from "lucide-react";
import axiosInstance from "../../api/axiosInstance";
import useAuth from "../../hooks/useAuth";
import PaginationBar from "@/component/pagination/pagination";
import Tooltip from "@/component/tooltip/Tooltip";
import PageHeader from "@/component/pageHeader/PageHeader";
import Loader from "@/component/Loader/Loader";
import "./WorkflowDesk.css";

const STAGE_LABELS = {
  DESIGN: "Design queue", DESIGN_REVIEW: "Manager review", SAMPLE: "Sample production",
  SAMPLE_REVIEW: "Sample review", MASS_QUEUE: "Production queue", WAITING: "Waiting",
  IN_PRODUCTION: "In production", FINANCE_PENDING: "Finance handover",
  FINANCE_REVIEW: "Finance review", PAYMENT_DUE: "Payment due",
  READY_TO_DELIVER: "Ready for delivery", DELIVERED: "Delivered",
};
const STAGE_FILTERS = ["ALL", ...Object.keys(STAGE_LABELS)];
const SECTION_STAGES = {
  overview: null,
  design: ["DESIGN", "DESIGN_REVIEW"],
  sample: ["SAMPLE", "SAMPLE_REVIEW"],
  production: ["SAMPLE", "SAMPLE_REVIEW", "MASS_QUEUE", "WAITING", "IN_PRODUCTION"],
  "in-production": ["SAMPLE", "IN_PRODUCTION"],
  completed: null,
  defects: null,
  audit: null,
  finance: ["FINANCE_PENDING", "FINANCE_REVIEW", "PAYMENT_DUE"],
  delivery: ["READY_TO_DELIVER", "DELIVERED"],
};
const ROLE_GROUPS = {
  manager: ["admin", "assistant", "first_manager", "second_manager"],
  designer: ["admin", "designer", "second_manager"],
  operator: ["admin", "operator", "print_operator", "garment_operator"],
  finance: ["admin", "finance", "second_manager"],
  stock: ["admin", "store_keeper", "second_manager"],
};
const WAITING_REASONS = [
  ["ACTIVE_MACHINERY_OCCUPIED", "Active machinery occupied"],
  ["PRE_PRODUCTION_MAINTENANCE", "Pre-production maintenance"],
  ["MATERIAL_SETUP_IN_PROGRESS", "Material setup in progress"],
  ["SHIFT_HANDOVER", "Shift handover"],
  ["OTHER", "Other"],
];
const DOWNTIME_REASONS = [
  ["MACHINE_BREAKDOWN", "Machine breakdown"],
  ["POWER_GRID_FAILURE", "Power grid failure"],
  ["CONSUMABLE_JAM", "Consumable jam"],
  ["OTHER", "Other"],
];
const money = (value) => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", maximumFractionDigits: 2 }).format(Number(value || 0));
const dateTime = (value) => value ? new Date(value).toLocaleString() : "—";
const toLocalInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const stageClass = (stage) => String(stage || "").toLowerCase().replaceAll("_", "-");
const sectionFromPath = (pathname) => {
  const segment = pathname.split("/").filter(Boolean)[1];
  return Object.hasOwn(SECTION_STAGES, segment) ? segment : "overview";
};
const getRemaining = (dueAt, now) => {
  if (!dueAt) return null;
  return new Date(dueAt).getTime() - now;
};
const formatRemaining = (milliseconds) => {
  if (milliseconds === null) return "No due time";
  const abs = Math.abs(milliseconds);
  const days = Math.floor(abs / 86400000);
  const hours = Math.floor((abs % 86400000) / 3600000);
  const minutes = Math.floor((abs % 3600000) / 60000);
  const value = `${days ? `${days}d ` : ""}${hours}h ${minutes}m`;
  return milliseconds < 0 ? `${value} overdue` : `${value} left`;
};

function WorkflowDesk({ embedded = false, sectionOverride = null, roleOverride = null }) {
  const { user } = useAuth();
  const location = useLocation();
  const role = String(roleOverride || user?.role || "").toLowerCase();
  const section = sectionOverride || sectionFromPath(location.pathname);
  const sectionStages = SECTION_STAGES[section];
  const [items, setItems] = useState([]);
  const [operators, setOperators] = useState([]);
  const [stockOptions, setStockOptions] = useState([]);
  const [stageFilter, setStageFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState(null);
  const [activeJob, setActiveJob] = useState(null);
  const [jobDetail, setJobDetail] = useState(null);
  const [form, setForm] = useState({});
  const [now, setNow] = useState(() => Date.now());
  const [timerReminder, setTimerReminder] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [designTab, setDesignTab] = useState("sample");
  const [prodTab, setProdTab] = useState("pending");
  const [completedTab, setCompletedTab] = useState(() =>
    role === "finance" || ["operator", "print_operator", "garment_operator"].includes(role) ? "production" : "design",
  );
  const [defects, setDefects] = useState([]);
  const [auditItems, setAuditItems] = useState([]);
  const [tableSkip, setTableSkip] = useState(0);
  const [tableLimit, setTableLimit] = useState(10);
  const contentRef = useRef(null);

  const [workflowSettings, setWorkflowSettings] = useState({
    unpaid_reminder_interval_days: 3,
    operator_reminder_interval_minutes: 30,
    payment_due_warning_hours: 24,
  });

  const can = (group) => ROLE_GROUPS[group]?.includes(role) || false;
  const isOperator = can("operator") && !can("manager");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (section === "completed") {
        params.view = "completed";
      } else if (section === "defects") {
        params.stages = "SAMPLE,MASS_QUEUE,WAITING,IN_PRODUCTION";
      } else {
        const requestedStages = sectionStages || (stageFilter !== "ALL" ? [stageFilter] : null);
        if (requestedStages?.length) params.stages = requestedStages.join(",");
      }
      if (search.trim()) params.q = search.trim();
      const [response, settingsResponse, operatorResponse, stockResponse, defectsResponse, auditResponse] = await Promise.all([
        section === "audit"
          ? Promise.resolve({ data: { items: [] } })
          : axiosInstance.get("workflow/jobs", { params }),
        axiosInstance.get("workflow/settings").catch(() => ({ data: null })),
        axiosInstance.get("workflow/operators").catch(() => ({ data: { items: [] } })),
        axiosInstance.get("workflow/stock-options").catch(() => ({ data: { items: [] } })),
        section === "defects"
          ? axiosInstance.get("workflow/defects").catch(() => ({ data: { items: [] } }))
          : Promise.resolve({ data: { items: [] } }),
        section === "audit"
          ? axiosInstance.get("workflow/operational-audit", { params: { limit: 200 } }).catch(() => ({ data: { items: [] } }))
          : Promise.resolve({ data: { items: [] } }),
      ]);
      setItems(response.data?.items || []);
      setDefects(defectsResponse.data?.items || []);
      setAuditItems(auditResponse.data?.items || []);
      if (settingsResponse.data) setWorkflowSettings(settingsResponse.data);
      setOperators(operatorResponse.data?.items || []);
      setStockOptions(stockResponse.data?.items || []);
      window.dispatchEvent(new CustomEvent("taza:workflow-counts-refresh"));
    } catch (err) {
      setError(err.response?.data?.detail || err.response?.data?.message || "Could not load the work centre. Check the database migration status and server connection.");
    } finally {
      setLoading(false);
    }
  }, [section, sectionStages, stageFilter, search]);

  useEffect(() => {
    let active = true;
    const params = {};
    if (section === "completed") {
      params.view = "completed";
    } else if (section === "defects") {
      params.stages = "SAMPLE,MASS_QUEUE,WAITING,IN_PRODUCTION";
    } else {
      const requestedStages = sectionStages || (stageFilter !== "ALL" ? [stageFilter] : null);
      if (requestedStages?.length) params.stages = requestedStages.join(",");
    }
    if (search.trim()) params.q = search.trim();
    Promise.all([
      section === "audit"
        ? Promise.resolve({ data: { items: [] } })
        : axiosInstance.get("workflow/jobs", { params }),
      axiosInstance.get("workflow/settings").catch(() => ({ data: null })),
      axiosInstance.get("workflow/operators").catch(() => ({ data: { items: [] } })),
      axiosInstance.get("workflow/stock-options").catch(() => ({ data: { items: [] } })),
      section === "defects"
        ? axiosInstance.get("workflow/defects").catch(() => ({ data: { items: [] } }))
        : Promise.resolve({ data: { items: [] } }),
      section === "audit"
        ? axiosInstance.get("workflow/operational-audit", { params: { limit: 200 } }).catch(() => ({ data: { items: [] } }))
        : Promise.resolve({ data: { items: [] } }),
    ])
      .then(([response, settingsResponse, operatorResponse, stockResponse, defectsResponse, auditResponse]) => {
        if (!active) return;
        setItems(response.data?.items || []);
        setDefects(defectsResponse.data?.items || []);
        setAuditItems(auditResponse.data?.items || []);
        if (settingsResponse.data) setWorkflowSettings(settingsResponse.data);
        setOperators(operatorResponse.data?.items || []);
        setStockOptions(stockResponse.data?.items || []);
        setError("");
        window.dispatchEvent(new CustomEvent("taza:workflow-counts-refresh"));
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.message ||
              "Could not load the work centre. Check the database migration status and server connection.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [section, sectionStages, stageFilter, search]);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(interval);
  }, []);
  useEffect(() => {
    if (!isOperator) return undefined;
    const interval = window.setInterval(() => setTimerReminder(true), Number(workflowSettings.operator_reminder_interval_minutes || 30) * 60000);
    return () => window.clearInterval(interval);
  }, [isOperator, workflowSettings.operator_reminder_interval_minutes]);

  const designTabSets = useMemo(() => {
    const sample = items.filter(
      (item) =>
        item.stage === "DESIGN" &&
        item.design_status !== "WAITING" &&
        (item.production_type === "SAMPLE" || item.sample_required !== false),
    );
    const mass = items.filter(
      (item) =>
        item.stage === "DESIGN" &&
        item.design_status !== "WAITING" &&
        (item.production_type === "MASS_PRODUCTION" || item.sample_required === false),
    );
    const waiting = items.filter(
      (item) => item.stage === "DESIGN" && item.design_status === "WAITING",
    );
    const review = items.filter((item) => item.stage === "DESIGN_REVIEW");
    return { sample, mass, waiting, review };
  }, [items]);

  const prodTabSets = useMemo(() => {
    const pending = items.filter(
      (item) =>
        (item.stage === "MASS_QUEUE" ||
          (item.stage === "SAMPLE" && ["WAITING", "REJECTED", null, undefined].includes(item.sample_status))) &&
        item.stage !== "WAITING",
    );
    const active = items.filter(
      (item) =>
        item.stage === "IN_PRODUCTION" ||
        item.stage === "SAMPLE_REVIEW" ||
        (item.stage === "SAMPLE" && ["ACCEPTED", "IN_PROGRESS"].includes(item.sample_status)),
    );
    const waiting = items.filter((item) => item.stage === "WAITING");
    return { pending, active, waiting };
  }, [items]);

  const completedTabSets = useMemo(() => {
    const design = items.filter(
      (item) =>
        Boolean(item.design_required) &&
        (Boolean(item.design_approved_at) || ["SENT", "APPROVED"].includes(item.design_status)),
    );
    const production = items.filter(
      (item) =>
        Boolean(item.production_completed_at) ||
        ["FINANCE_PENDING", "FINANCE_REVIEW", "PAYMENT_DUE", "READY_TO_DELIVER", "DELIVERED"].includes(
          item.stage,
        ),
    );
    return { design, production };
  }, [items]);

  const visibleItems = useMemo(() => {
    if (section === "design") return designTabSets[designTab] || [];
    if (section === "production") return prodTabSets[prodTab] || [];
    if (section === "in-production") {
      return items.filter(
        (item) =>
          item.stage === "IN_PRODUCTION" ||
          (item.stage === "SAMPLE" && item.sample_status === "IN_PROGRESS"),
      );
    }
    if (section === "completed") return completedTabSets[completedTab] || [];
    if (!sectionStages && stageFilter === "ALL") return items;
    if (!sectionStages) return items.filter((item) => item.stage === stageFilter);
    return items.filter((item) => sectionStages.includes(item.stage));
  }, [
    section,
    designTabSets,
    designTab,
    prodTabSets,
    prodTab,
    completedTabSets,
    completedTab,
    items,
    sectionStages,
    stageFilter,
  ]);

  const counts = useMemo(() => ({
    active: items.filter((item) => item.stage !== "DELIVERED").length,
    design: items.filter((item) => ["DESIGN", "DESIGN_REVIEW"].includes(item.stage)).length,
    production: items.filter((item) => ["SAMPLE", "SAMPLE_REVIEW", "MASS_QUEUE", "WAITING", "IN_PRODUCTION"].includes(item.stage)).length,
    finance: items.filter((item) => ["FINANCE_PENDING", "FINANCE_REVIEW", "PAYMENT_DUE"].includes(item.stage)).length,
  }), [items]);

  const openDialog = useCallback((job, action) => {
    setActiveJob(job || null);
    setJobDetail(null);
    setDialog(action);
    setForm({
      approved_quantity: job?.approved_quantity || job?.quantity || "",
      due_at: toLocalInput(job?.production_due_at || job?.due_date),
      priority: job?.production_priority || job?.job_priority || "medium",
      material_source: job?.material_source || "COMPANY_STOCK",
      payment_status: job?.payment_status || "UNPAID",
      total_amount: job?.payment_total || "",
      received_amount: job?.payment_received || "",
      payment_due_at: toLocalInput(job?.payment_due_at),
      payment_method: "cash",
      reason: "",
      reason_code: "ACTIVE_MACHINERY_OCCUPIED",
      note: "",
      channel: "TELEGRAM",
      reference: "",
      invoice_reference: job?.invoice_reference || "",
      official_receipt_number: job?.official_receipt_number || "",
      payee_name: "",
      bank_account: "",
      cheque_number: "",
      vat_amount: job?.vat_amount || "0",
      withholding_amount: job?.withholding_amount || "0",
      recipient_name: "",
      delivery_note: "",
      cause: "MACHINE_BREAKDOWN",
      defective_quantity: "1",
      stock_item_id: action?.stockItemId || "",
      replacement_quantity: action?.replacementQuantity || "",
      material_owner: job?.material_source === "CUSTOMER_SUPPLIED" ? "CUSTOMER" : "COMPANY",
      material_name: "",
      material_grade: "",
      condition_notes: "",
      received_at: toLocalInput(new Date()),
      material_quantity: "1",
      returned_quantity: action?.returnedQuantity ?? "0",
      material_unit: "",
      material_notes: "",
      unpaid_reminder_interval_days: workflowSettings.unpaid_reminder_interval_days,
      operator_reminder_interval_minutes: workflowSettings.operator_reminder_interval_minutes,
      payment_due_warning_hours: workflowSettings.payment_due_warning_hours,
    });
  }, [workflowSettings.operator_reminder_interval_minutes, workflowSettings.payment_due_warning_hours, workflowSettings.unpaid_reminder_interval_days]);

  const overdueJob =
    !isOperator || section !== "production"
      ? null
      : items.find(
          (job) =>
            ["MASS_QUEUE", "WAITING", "IN_PRODUCTION"].includes(job.stage) &&
            job.production_due_at &&
            new Date(job.production_due_at).getTime() <= now &&
            !job.overdue_reported_at,
        ) || null;

  useEffect(() => {
    if (overdueJob && (!dialog || dialog.kind !== "overdue" || activeJob?.id !== overdueJob.id)) {
      Promise.resolve().then(() => openDialog(overdueJob, { kind: "overdue" }));
    }
  }, [overdueJob, dialog, activeJob?.id, openDialog]);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const closeDialog = () => {
    if (dialog?.kind === "overdue" && overdueJob?.id === activeJob?.id) return;
    setDialog(null);
    setActiveJob(null);
    setForm({});
  };

  async function perform(job, endpoint, payload, success) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await axiosInstance.post(`workflow/jobs/${job.id}/${endpoint}`, payload);
      setNotice(success || "Workflow updated successfully.");
      setDialog(null);
      setActiveJob(null);
      setForm({});
      await load();
    } catch (err) {
      setError(err.response?.data?.detail || err.response?.data?.message || "The action could not be completed. Review the required fields and try again.");
    } finally {
      setSaving(false);
    }
  }

  const openDetail = async (job) => {
    setActiveJob(job);
    setDetailLoading(true);
    setJobDetail(null);
    try {
      const response = await axiosInstance.get(`workflow/jobs/${job.id}`);
      setJobDetail(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not load job details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const submitDialog = async () => {
    if (!activeJob || !dialog) return;
    const iso = (value) => value ? new Date(value).toISOString() : null;
    if (dialog.kind === "confirm-action") {
      perform(activeJob, dialog.endpoint, { action: dialog.action }, dialog.successMessage);
    } else if (dialog.kind === "design-send") {
      perform(activeJob, "design", { action: "sent", channel: form.channel, reference: form.reference, note: form.note }, "Design handoff recorded and sent for manager review.");
    } else if (dialog.kind === "design-waiting") {
      perform(activeJob, "design", { action: "waiting", reason: form.reason }, "Design task moved to waiting collection.");
    } else if (dialog.kind === "materials") {
      const item = {
        material_owner: form.material_owner,
        quantity: Number(form.material_quantity),
        unit: form.material_unit || null,
        notes: form.material_notes || null,
      };
      if (form.material_owner === "COMPANY") item.stock_item_id = form.stock_item_id;
      else Object.assign(item, {
        material_name: form.material_name,
        material_grade: form.material_grade,
        condition_notes: form.condition_notes,
        received_at: iso(form.received_at),
      });
      perform(activeJob, "materials", { items: [item] }, "Material receipt/consumption batch recorded.");
    } else if (dialog.kind === "overdue") {
      perform(activeJob, "overdue", { reason: form.reason }, "Overdue root cause submitted to management.");
    } else if (dialog.kind === "downtime-start" || dialog.kind === "downtime-resume") {
      perform(activeJob, "downtime", {
        action: dialog.kind === "downtime-start" ? "start" : "resume",
        cause: form.cause,
        note: form.note || form.reason,
      }, dialog.kind === "downtime-start" ? "Downtime recorded. The job timer is paused." : "Production timer resumed and adjusted for downtime.");
    } else if (dialog.kind === "wastage") {
      perform(activeJob, "wastage", {
        action: "report",
        defective_quantity: Number(form.defective_quantity),
        cause: form.reason,
        notes: form.note,
        stock_item_id: form.stock_item_id || null,
        replacement_quantity: form.replacement_quantity ? Number(form.replacement_quantity) : null,
      }, "Wastage recorded. Any replacement stock requires manager approval.");
    } else if (dialog.kind === "waiting") {
      perform(activeJob, "production", { action: "waiting", reason_code: form.reason_code, reason: form.reason }, "Waiting reason recorded and sent to management.");
    } else if (dialog.kind === "delay") {
      perform(activeJob, "production", { action: "delay", reason: form.reason }, "Production delay recorded and sent to management.");
    } else if (dialog.kind === "note-action") {
      perform(activeJob, dialog.endpoint, { action: dialog.action, note: form.note }, dialog.action === "revision" ? "Design revision requested." : "Sample rejection recorded.");
    } else if (dialog.kind === "wastage-review") {
      perform(activeJob, "wastage", { action: dialog.action, wastage_id: dialog.wastageId, stock_item_id: form.stock_item_id || null, replacement_quantity: form.replacement_quantity ? Number(form.replacement_quantity) : null, note: form.note }, dialog.action === "approve" ? "Replacement material approved and inventory adjusted." : "Wastage replacement request rejected.");
    } else if (dialog.kind === "material-return") {
      perform(activeJob, "materials/return", { receipt_id: dialog.receiptId, returned_quantity: Number(form.returned_quantity), notes: form.note }, "Customer material return recorded.");
    } else if (dialog.kind === "sample-dispatch") {
      perform(activeJob, "sample", {
        action: "approve",
        approved_quantity: Number(form.approved_quantity),
        due_at: iso(form.due_at),
        priority: form.priority,
        material_source: form.material_source,
        operator_id: form.operator_id || null,
        note: form.note,
      }, "Sample approved and mass production dispatched to the floor.");
    } else if (dialog.kind === "payment") {
      perform(activeJob, "finance", {
        action: "payment",
        payment_status: form.payment_status,
        total_amount: Number(form.total_amount),
        received_amount: Number(form.received_amount),
        payment_method: Number(form.received_amount) > Number(activeJob.payment_received || 0) ? form.payment_method : null,
        payment_due_at: iso(form.payment_due_at),
        invoice_reference: form.invoice_reference,
        official_receipt_number: form.official_receipt_number,
        vat_amount: Number(form.vat_amount || 0),
        withholding_amount: Number(form.withholding_amount || 0),
        payee_name: form.payee_name,
        bank_account: form.bank_account,
        cheque_number: form.cheque_number,
        reference: form.reference,
        notes: form.note,
      }, "Payment register updated.");
    } else if (dialog.kind === "delivery") {
      perform(activeJob, "finance", { action: "deliver", recipient_name: form.recipient_name, notes: form.delivery_note }, "Delivery confirmation saved.");
    } else if (dialog.kind === "clearance" || dialog.kind === "hold" || dialog.kind === "release-hold") {
      const action = dialog.kind === "clearance" ? "clear" : dialog.kind === "hold" ? "hold" : "release_hold";
      perform(activeJob, "finance", { action, note: form.note, reason: form.reason || form.note }, action === "clear" ? "Finance clearance granted." : action === "hold" ? "Payment hold applied." : "Payment hold released.");
    } else if (dialog.kind === "settings") {
      setSaving(true);
      setError("");
      try {
        const response = await axiosInstance.patch("workflow/settings", {
          unpaid_reminder_interval_days: Number(form.unpaid_reminder_interval_days),
          operator_reminder_interval_minutes: Number(form.operator_reminder_interval_minutes),
          payment_due_warning_hours: Number(form.payment_due_warning_hours),
        });
        setWorkflowSettings(response.data);
        setNotice("Workflow reminder settings saved.");
        setDialog(null);
      } catch (err) {
        setError(err.response?.data?.detail || err.message || "Could not save workflow settings.");
      } finally { setSaving(false); }
    }
  };

  const confirmAction = (job, endpoint, action, confirmTitle, confirmBody, successMessage) =>
    openDialog(job, { kind: "confirm-action", endpoint, action, confirmTitle, confirmBody, successMessage });

  const actionsFor = (job) => {
    const actions = [];
    if (job.stage === "DESIGN" && can("designer")) {
      if (!job.design_by || job.design_by === user?.id) {
        if (job.design_by !== user?.id) actions.push(["Accept task", "primary", () => confirmAction(job, "design", "accept", "Accept design task?", `Assign ${job.job_number} to your design queue?`, "Design task assigned to you.")]);
        else actions.push(["Confirm design sent", "primary", () => openDialog(job, { kind: "design-send" })]);
        if (job.design_status !== "WAITING") {
          actions.push(["Mark waiting", "secondary", () => openDialog(job, { kind: "design-waiting" })]);
        }
      }
    }
    if (job.stage === "DESIGN_REVIEW" && can("manager")) {
      actions.push(["Approve design", "primary", () => confirmAction(job, "design", "approve", "Approve design?", `Confirm design approval for ${job.job_number}?`, "Design approved and routed to the next stage.")]);
      actions.push(["Request revision", "secondary", () => openDialog(job, { kind: "note-action", endpoint: "design", action: "revision" })]);
    }
    if (job.stage === "SAMPLE" && isOperator) {
      if (["WAITING", "REJECTED", null].includes(job.sample_status)) actions.push(["Accept sample", "primary", () => confirmAction(job, "sample", "accept", "Accept sample task?", `Acknowledge receipt of sample for ${job.job_number}?`, "Sample receipt acknowledged.")]);
      else if (job.sample_status === "ACCEPTED") actions.push(["Start sample", "primary", () => confirmAction(job, "sample", "start", "Start sample?", `Confirm starting sample production for ${job.job_number}?`, "Sample production started.")]);
      else if (job.sample_status === "IN_PROGRESS") actions.push(["Complete sample", "primary", () => confirmAction(job, "sample", "complete", "Complete sample?", `Confirm sample is finished for ${job.job_number}?`, "Sample completed and sent for manager review.")]);
    }
    if (job.stage === "SAMPLE_REVIEW" && can("manager")) {
      actions.push(["Approve sample & dispatch", "primary", () => openDialog(job, { kind: "sample-dispatch" })]);
      actions.push(["Reject sample", "secondary", () => openDialog(job, { kind: "note-action", endpoint: "sample", action: "reject" })]);
    }
    if (["MASS_QUEUE", "WAITING"].includes(job.stage) && isOperator) {
      actions.push(["Start production", "primary", () => confirmAction(job, "production", "start", "Start production?", `Confirm starting mass production on ${job.job_number}?`, "Production started.")]);
      actions.push(["Mark waiting", "secondary", () => openDialog(job, { kind: "waiting" })]);
    }
    if (job.stage === "IN_PRODUCTION" && isOperator) {
      if (!job.downtime_started_at) {
        if (!job.materials_recorded) actions.push(["Record materials", "secondary", () => openDialog(job, { kind: "materials" })]);
        actions.push(["Hold / Downtime", "secondary", () => openDialog(job, { kind: "downtime-start" })]);
        actions.push(["Hold (Waiting)", "secondary", () => openDialog(job, { kind: "waiting" })]);
        actions.push(["Report defect", "secondary", () => openDialog(job, { kind: "wastage" })]);
        if (job.materials_recorded || !job.material_source) actions.push(["Complete production", "primary", () => confirmAction(job, "production", "complete", "Complete production?", `Confirm production is finished for ${job.job_number}?`, "Production completed and sent to Finance.")]);
      } else {
        actions.push(["Resume production", "primary", () => openDialog(job, { kind: "downtime-resume" })]);
      }
    }
    if (job.stage === "FINANCE_PENDING" && can("finance")) actions.push(["Confirm finance receipt", "primary", () => confirmAction(job, "finance", "receive", "Confirm finance receipt?", `Confirm receiving ${job.job_number} into Finance?`, "Finance receipt acknowledged.")]);
    if (["FINANCE_REVIEW", "PAYMENT_DUE", "READY_TO_DELIVER", "DELIVERED"].includes(job.stage) && can("finance")) {
      if (job.stage !== "DELIVERED" || job.payment_status !== "PAID") actions.push(["Record payment", "primary", () => openDialog(job, { kind: "payment" })]);
      if (job.payment_hold) actions.push(["Release payment hold", "secondary", () => openDialog(job, { kind: "release-hold" })]);
      else if (["FINANCE_REVIEW", "PAYMENT_DUE", "READY_TO_DELIVER"].includes(job.stage)) actions.push(["Apply payment hold", "secondary", () => openDialog(job, { kind: "hold" })]);
      if (["FINANCE_REVIEW", "PAYMENT_DUE"].includes(job.stage) && !job.finance_cleared_at) actions.push(["Clear for delivery", "primary", () => openDialog(job, { kind: "clearance" })]);
    }
    if (job.stage === "READY_TO_DELIVER" && ["admin", "first_manager"].includes(role)) {
      if (!job.payment_hold && job.finance_cleared_at) actions.push(["Confirm handover", "primary", () => openDialog(job, { kind: "delivery" })]);
    }
    return actions;
  };

  const sectionInfo = {
    overview: ["Production & Resource System", "A unified view of customer work, production progress, finance and delivery."],
    design: ["Design Queue", "Design-required jobs awaiting action across Sample, Mass Production, and Waiting tabs."],
    sample: ["Sample Desk", "Track sample acceptance, execution and client sign-off before mass production."],
    production: ["New Production Queue", "Unactioned production orders, active floor jobs, and waiting collections."],
    "in-production": ["In Production", "Active jobs currently running on the production floor."],
    completed: ["Completed Productions", "Completed Design Jobs and Completed Productions organized in separate tab tables."],
    defects: ["Report Defects", "Report production defects/wastage and track manager replacement approvals."],
    audit: ["Operational Audit Log", "Operational workflow history from registration through production and delivery."],
    finance: ["Finance Desk", "Receive completed work, record payment evidence and control clearance."],
    delivery: ["Delivery & Handover", "Release only financially cleared jobs and retain proof of customer handover."],
  };
  const [title, description] = sectionInfo[section] || sectionInfo.overview;
  const sectionIcon = { overview: Factory, design: FileCheck2, sample: PackageCheck, production: Activity, "in-production": Factory, completed: CheckCircle2, defects: AlertTriangle, audit: ClipboardList, finance: Wallet, delivery: Truck }[section] || Factory;
  const SectionIcon = sectionIcon;

  const filteredStageOptions = sectionStages ? ["ALL", ...sectionStages] : STAGE_FILTERS;

  const renderActionDialog = () => {
    if (!dialog || !activeJob) return null;
    const isBlocking = dialog.kind === "overdue";
    const head = {
      "confirm-action": dialog.confirmTitle || "Confirm action",
      "design-send": "Confirm design handoff", "design-waiting": "Mark design task waiting", "materials": "Record production materials",
      "overdue": "Overdue accountability required", "downtime-start": "Report machine downtime",
      "downtime-resume": "Resume production", "wastage": "Report defective output",
      "sample-dispatch": "Approve sample & dispatch production", "payment": "Record payment transaction",
      "delivery": "Confirm customer handover", "clearance": "Grant finance clearance",
      "hold": "Apply payment hold", "release-hold": "Release payment hold",
      "waiting": "Add job to waiting queue", "delay": "Report production delay",
      "note-action": dialog.action === "revision" ? "Request design revision" : "Reject sample",
    }[dialog.kind] || "Update workflow";

    return <div className={`tw-modal-backdrop${isBlocking ? " is-blocking" : ""}`} role="presentation" onMouseDown={(event) => { if (!isBlocking && event.target === event.currentTarget) closeDialog(); }}>
      <form className="tw-modal" onSubmit={(event) => { event.preventDefault(); submitDialog(); }}>
        <div className="tw-modal-head"><div><span className="tw-eyebrow">{activeJob.job_number}</span><h3>{head}</h3></div>{!isBlocking && <button type="button" className="tw-icon-button" onClick={closeDialog} aria-label="Close dialog"><XCircle size={20}/></button>}</div>
        <div className="tw-modal-body">
          {dialog.kind === "confirm-action" && (
            <p className="tw-helper" style={{ fontSize: 13, color: "#111111" }}>
              {dialog.confirmBody || "Confirm performing this action?"}
            </p>
          )}
          {dialog.kind === "design-waiting" && <>
            <label>Waiting reason<textarea required minLength={3} rows={3} value={form.reason} onChange={(e) => setField("reason", e.target.value)} placeholder="Explain why this design job is waiting (e.g., waiting client artwork or clarification)."/></label>
          </>}
          {dialog.kind === "design-send" && <>
            <p className="tw-helper">Record how the completed proof was delivered to the manager. This does not send a Telegram message automatically.</p>
            <label>Handoff channel<select required value={form.channel} onChange={(e) => setField("channel", e.target.value)}><option value="TELEGRAM">Telegram</option><option value="USB">USB / Flash drive</option><option value="OTHER">Other</option></select></label>
            <label>File reference / note<input value={form.reference} onChange={(e) => setField("reference", e.target.value)} placeholder="File name, folder or conversation reference"/></label>
          </>}
          {dialog.kind === "materials" && <>
            <p className="tw-helper">Record actual material consumption or customer material custody. The system records one idempotent material batch per job.</p>
            <label>Material source<select value={form.material_owner} onChange={(e) => setField("material_owner", e.target.value)}><option value="COMPANY">Company stock</option><option value="CUSTOMER">Customer supplied</option></select></label>
            {form.material_owner === "COMPANY" ? <label>Stock item<select required value={form.stock_item_id} onChange={(e) => { const selected = stockOptions.find((item) => item.id === e.target.value); setField("stock_item_id", e.target.value); setField("material_unit", selected?.unit || ""); }}><option value="">Select a stock item</option>{stockOptions.map((item) => <option key={item.id} value={item.id}>{item.item_code} · {item.item_name} (available {item.available_quantity} {item.unit || ""})</option>)}</select></label> : <>
              <label>Material name<input required value={form.material_name} onChange={(e) => setField("material_name", e.target.value)} placeholder="Customer-provided fabric, paper, etc."/></label>
              <div className="tw-form-grid"><label>Received on<input type="datetime-local" value={form.received_at} onChange={(e) => setField("received_at", e.target.value)}/></label><label>Grade / quality<input value={form.material_grade} onChange={(e) => setField("material_grade", e.target.value)} placeholder="Optional"/></label></div>
              <label>Condition on receipt<textarea rows={2} value={form.condition_notes} onChange={(e) => setField("condition_notes", e.target.value)}/></label>
            </>}
            <div className="tw-form-grid"><label>Quantity<input required type="number" min="0.01" step="0.01" value={form.material_quantity} onChange={(e) => setField("material_quantity", e.target.value)}/></label><label>Unit<input value={form.material_unit} onChange={(e) => setField("material_unit", e.target.value)} placeholder="pcs / m / kg"/></label></div>
            <label>Notes<textarea rows={2} value={form.material_notes} onChange={(e) => setField("material_notes", e.target.value)}/></label>
          </>}
          {dialog.kind === "sample-dispatch" && <>
            <div className="tw-form-grid"><label>Approved production quantity<input required type="number" min="1" step="1" value={form.approved_quantity} onChange={(e) => setField("approved_quantity", e.target.value)}/></label><label>Urgency<select value={form.priority} onChange={(e) => setField("priority", e.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Emergency</option></select></label></div>
            <label>Due date and time<input required type="datetime-local" value={form.due_at} onChange={(e) => setField("due_at", e.target.value)}/></label>
            <label>Production material source<select value={form.material_source} onChange={(e) => setField("material_source", e.target.value)}><option value="COMPANY_STOCK">Taza company stock</option><option value="CUSTOMER_SUPPLIED">Customer supplied</option></select></label>
            <label>Assign operator<select value={form.operator_id || ""} onChange={(e) => setField("operator_id", e.target.value)}><option value="">Leave unassigned</option>{operators.map((operator) => <option key={operator.id} value={operator.id}>{operator.name} · {operator.role?.replaceAll("_", " ")}</option>)}</select></label>
            <label>Client approval note<textarea required minLength={3} rows={2} value={form.note} onChange={(e) => setField("note", e.target.value)} placeholder="Record client confirmation / sample approval."/></label>
          </>}
          {dialog.kind === "waiting" && <>
            <label>Waiting reason<select required value={form.reason_code} onChange={(e) => setField("reason_code", e.target.value)}>{WAITING_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Explanation<textarea required minLength={3} rows={3} value={form.reason} onChange={(e) => setField("reason", e.target.value)} placeholder="Explain what is blocking this job."/></label>
          </>}
          {dialog.kind === "delay" && <label>Delay explanation<textarea required minLength={3} rows={4} value={form.reason} onChange={(e) => setField("reason", e.target.value)} placeholder="Describe the cause and expected impact."/></label>}
          {dialog.kind === "overdue" && <>
            <div className="tw-blocking-message"><AlertTriangle size={20}/><div><strong>This production deadline has passed.</strong><span>Submit the root cause before taking another production action. The cause is sent to management and retained in the job history.</span></div></div>
            <p className="tw-helper">Due: {dateTime(activeJob.production_due_at)}</p>
            <label>Mandatory root cause<textarea required minLength={5} rows={4} autoFocus value={form.reason} onChange={(e) => setField("reason", e.target.value)} placeholder="Explain why this job was not started or completed by its deadline."/></label>
          </>}
          {dialog.kind === "downtime-start" && <>
            <label>Downtime cause<select value={form.cause} onChange={(e) => setField("cause", e.target.value)}>{DOWNTIME_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Details<textarea required minLength={3} rows={3} value={form.note} onChange={(e) => setField("note", e.target.value)} placeholder="Describe the equipment or power issue."/></label>
          </>}
          {dialog.kind === "downtime-resume" && <label>Resolution / restart note<textarea required minLength={3} rows={3} value={form.note} onChange={(e) => setField("note", e.target.value)} placeholder="Describe how production resumed."/></label>}
          {dialog.kind === "wastage" && <>
            <div className="tw-form-grid"><label>Defective quantity<input required type="number" min="0.01" step="0.01" value={form.defective_quantity} onChange={(e) => setField("defective_quantity", e.target.value)}/></label><label>Replacement quantity<input type="number" min="0.01" step="0.01" value={form.replacement_quantity} onChange={(e) => setField("replacement_quantity", e.target.value)}/></label></div>
            <label>Cause<textarea required minLength={3} rows={2} value={form.reason} onChange={(e) => setField("reason", e.target.value)} placeholder="Describe the defect or damage."/></label>
            <label>Replacement stock item<select value={form.stock_item_id} onChange={(e) => setField("stock_item_id", e.target.value)}><option value="">No replacement stock requested</option>{stockOptions.map((item) => <option key={item.id} value={item.id}>{item.item_name} · {item.available_quantity} {item.unit || ""} available</option>)}</select></label>
            <p className="tw-helper">Additional company stock is not deducted until the Second Manager approves the replacement request.</p>
          </>}
          {dialog.kind === "wastage-review" && <>
            <p className="tw-helper">{dialog.action === "approve" ? "The replacement stock movement will be posted only after this approval succeeds." : "Reject this replacement request and retain the defect record for reporting."}</p>
            {dialog.action === "approve" && <>
              <label>Replacement stock item<select required value={form.stock_item_id} onChange={(e) => setField("stock_item_id", e.target.value)}><option value="">Choose stock item</option>{stockOptions.map((item) => <option key={item.id} value={item.id}>{item.item_name} · {item.available_quantity} {item.unit || ""} available</option>)}</select></label>
              <label>Replacement quantity<input required type="number" min="0.01" step="0.01" value={form.replacement_quantity} onChange={(e) => setField("replacement_quantity", e.target.value)}/></label>
            </>}
            <label>Review note<textarea required minLength={3} rows={2} value={form.note} onChange={(e) => setField("note", e.target.value)}/></label>
          </>}
          {dialog.kind === "material-return" && <>
            <p className="tw-helper">Record the unused customer-supplied material returned with the completed job.</p>
            <label>Returned quantity<input required type="number" min="0" step="0.01" value={form.returned_quantity} onChange={(e) => setField("returned_quantity", e.target.value)}/></label>
            <label>Return note<textarea rows={2} value={form.note} onChange={(e) => setField("note", e.target.value)}/></label>
          </>}
          {dialog.kind === "payment" && <>
            <label>Payment classification<select value={form.payment_status} onChange={(e) => setField("payment_status", e.target.value)}><option value="PAID">Full payment</option><option value="PARTIAL">Partial payment</option><option value="CREDIT">Credit</option><option value="UNPAID">Unpaid</option></select></label>
            <div className="tw-form-grid"><label>Job total (ETB)<input required type="number" min="0.01" step="0.01" value={form.total_amount} onChange={(e) => setField("total_amount", e.target.value)}/></label><label>Total received to date (ETB)<input required type="number" min={Number(activeJob.payment_received || 0)} step="0.01" value={form.received_amount} onChange={(e) => setField("received_amount", e.target.value)}/></label></div>
            {Number(form.received_amount) > Number(activeJob.payment_received || 0) && <>
              <label>New payment method<select value={form.payment_method} onChange={(e) => setField("payment_method", e.target.value)}><option value="cash">Cash</option><option value="bank">Bank transfer</option><option value="cheque">Cheque</option></select></label>
              {form.payment_method === "cash" && <label>Received by staff member<input required value={form.payee_name} onChange={(e) => setField("payee_name", e.target.value)}/></label>}
              {form.payment_method === "bank" && <><label>Receiving bank account<input required value={form.bank_account} onChange={(e) => setField("bank_account", e.target.value)}/></label><label>Transaction reference<input required value={form.reference} onChange={(e) => setField("reference", e.target.value)}/></label></>}
              {form.payment_method === "cheque" && <><label>Receiving bank account<input required value={form.bank_account} onChange={(e) => setField("bank_account", e.target.value)}/></label><label>Cheque number<input required value={form.cheque_number} onChange={(e) => setField("cheque_number", e.target.value)}/></label><label>Cheque received by staff<input required value={form.payee_name} onChange={(e) => setField("payee_name", e.target.value)}/></label></>}
            </>}
            {form.payment_status !== "PAID" && <label>Outstanding payment due date<input required type="datetime-local" value={form.payment_due_at} onChange={(e) => setField("payment_due_at", e.target.value)}/></label>}
            <div className="tw-form-grid"><label>VAT amount (ETB)<input type="number" min="0" step="0.01" value={form.vat_amount} onChange={(e) => setField("vat_amount", e.target.value)}/></label><label>Withholding (ETB)<input type="number" min="0" step="0.01" value={form.withholding_amount} onChange={(e) => setField("withholding_amount", e.target.value)}/></label></div>
            <div className="tw-form-grid"><label>Official receipt no.<input value={form.official_receipt_number} onChange={(e) => setField("official_receipt_number", e.target.value)}/></label><label>Invoice reference<input value={form.invoice_reference} onChange={(e) => setField("invoice_reference", e.target.value)}/></label></div>
            <label>Finance note<input value={form.note} onChange={(e) => setField("note", e.target.value)}/></label>
          </>}
          {dialog.kind === "clearance" && <><p className="tw-helper">Finance clearance authorizes the First Manager to deliver this job. Partial, credit and unpaid balances must have a due date. Active payment holds must be released first.</p><label>Clearance note<textarea required minLength={3} rows={3} value={form.note} onChange={(e) => setField("note", e.target.value)}/></label></>}
          {dialog.kind === "hold" && <label>Payment hold reason<textarea required minLength={3} rows={3} value={form.reason} onChange={(e) => setField("reason", e.target.value)}/></label>}
          {dialog.kind === "release-hold" && <label>Reason for releasing hold<textarea required minLength={3} rows={3} value={form.reason} onChange={(e) => setField("reason", e.target.value)}/></label>}
          {dialog.kind === "delivery" && <>
            <div className="tw-blocking-message success"><ShieldCheck size={20}/><div><strong>Finance clearance verified</strong><span>Confirm the person receiving the completed job. This action closes the work order lifecycle.</span></div></div>
            <label>Recipient name<input required minLength={2} value={form.recipient_name} onChange={(e) => setField("recipient_name", e.target.value)}/></label>
            <label>Handover note<textarea rows={3} value={form.delivery_note} onChange={(e) => setField("delivery_note", e.target.value)}/></label>
          </>}
          {dialog.kind === "note-action" && <label>{dialog.action === "revision" ? "Revision instructions" : "Customer sample rejection reason"}<textarea required minLength={3} rows={4} value={form.note} onChange={(e) => setField("note", e.target.value)}/></label>}
          {dialog.kind === "settings" && <>
            <label>Repeat unpaid reminder interval (days)<input type="number" min="1" max="90" required value={form.unpaid_reminder_interval_days} onChange={(e) => setField("unpaid_reminder_interval_days", e.target.value)}/></label>
            <label>Operator reminder interval (minutes)<input type="number" min="5" max="240" required value={form.operator_reminder_interval_minutes} onChange={(e) => setField("operator_reminder_interval_minutes", e.target.value)}/></label>
            <label>Payment due warning window (hours)<input type="number" min="1" max="168" required value={form.payment_due_warning_hours} onChange={(e) => setField("payment_due_warning_hours", e.target.value)}/></label>
          </>}
        </div>
        <div className="tw-modal-footer">{!isBlocking && <button type="button" className="tw-button quiet" onClick={closeDialog}>Cancel</button>}<button type="submit" className="tw-button primary" disabled={saving}>{saving ? "Saving…" : isBlocking ? "Submit overdue cause" : "Confirm action"}</button></div>
      </form>
    </div>;
  };

  const openSettings = () => openDialog({ job_number: "SYSTEM SETTINGS" }, { kind: "settings" });
  const openTimerReminder = (job) => {
    const row = document.getElementById(`tw-job-${job.id}`);
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
    row?.classList.add("is-highlighted");
    window.setTimeout(() => row?.classList.remove("is-highlighted"), 2200);
    setTimerReminder(false);
  };

  return <main className="taza-workflow page-loader-host" ref={contentRef} style={embedded ? { padding: 0 } : undefined}>
    {loading && <Loader />}
    {!embedded && (
      <PageHeader
        title={title}
        subtitle={description}
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          ...(section !== "overview" ? [{ label: "Work Centre", href: "/workflow" }] : []),
          title,
        ]}
        actions={
          <div className="tw-heading-actions">
            {["admin", "second_manager"].includes(role) && (
              <Tooltip content="Configure reminder and countdown thresholds" position="bottom">
                <button type="button" className="tw-button quiet" onClick={openSettings}><Wrench size={16}/> Settings</button>
              </Tooltip>
            )}
            <Tooltip content="Reload work centre items" position="bottom">
              <button type="button" className="tw-button quiet" onClick={load} disabled={loading}><RefreshCw size={16}/> Refresh</button>
            </Tooltip>
          </div>
        }
      />
    )}

    {notice && <div className="tw-alert success" role="status"><CheckCircle2 size={17}/><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}
    {error && <div className="tw-alert error" role="alert"><AlertTriangle size={17}/><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}

    <section className="tw-summary-grid" aria-label="Workflow summary">
      <article className="tw-summary-card"><span className="tw-summary-icon ink"><ClipboardList size={19}/></span><div><small>Open work</small><strong>{counts.active}</strong></div><span className="tw-summary-foot">Active lifecycle</span></article>
      <article className="tw-summary-card"><span className="tw-summary-icon teal"><FileCheck2 size={19}/></span><div><small>Design desk</small><strong>{counts.design}</strong></div><span className="tw-summary-foot">Awaiting review or artwork</span></article>
      <article className="tw-summary-card"><span className="tw-summary-icon gold"><Factory size={19}/></span><div><small>Production</small><strong>{counts.production}</strong></div><span className="tw-summary-foot">Samples and floor queues</span></article>
      <article className="tw-summary-card"><span className="tw-summary-icon violet"><CircleDollarSign size={19}/></span><div><small>Finance cases</small><strong>{counts.finance}</strong></div><span className="tw-summary-foot">Receipt, review or due</span></article>
    </section>

    <section className="tw-panel">
      <div className="tw-panel-heading">
        <div className="tw-panel-title"><span className="tw-section-icon"><SectionIcon size={19}/></span><div><h2>{section === "overview" ? "Work order pipeline" : title}</h2><p>{section === "overview" ? "One record from customer request through production and handover." : `${visibleItems.length} records in this work area.`}</p></div></div>
        <span className="tw-count-pill">{visibleItems.length} records</span>
      </div>
      {section === "overview" && <div className="tw-stage-shortcuts">{[["design", "Design", counts.design], ["sample", "Sample", items.filter((j) => ["SAMPLE", "SAMPLE_REVIEW"].includes(j.stage)).length], ["production", "Production", counts.production], ["finance", "Finance", counts.finance]].map(([key, label, count]) => <a href={`/workflow/${key}`} key={key} className="tw-shortcut"><span>{label}</span><strong>{count}</strong><ArrowRight size={15}/></a>)}</div>}
      {section === "design" && (
        <div className="tw-tabs-bar" role="tablist" aria-label="Design queue tabs">
          {[
            ["sample", `Sample (${designTabSets.sample.length})`],
            ["mass", `Mass Production (${designTabSets.mass.length})`],
            ["waiting", `Waiting (${designTabSets.waiting.length})`],
            ["review", `In Review (${designTabSets.review.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={designTab === key}
              className={`tw-tab-btn${designTab === key ? " is-active" : ""}`}
              onClick={() => setDesignTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {section === "production" && (
        <div className="tw-tabs-bar" role="tablist" aria-label="Production queue tabs">
          {[
            ["pending", `Pending Action (${prodTabSets.pending.length})`],
            ["active", `Sample & Active (${prodTabSets.active.length})`],
            ["waiting", `Waiting Collections (${prodTabSets.waiting.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={prodTab === key}
              className={`tw-tab-btn${prodTab === key ? " is-active" : ""}`}
              onClick={() => setProdTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {section === "completed" && (
        <div className="tw-tabs-bar" role="tablist" aria-label="Completed productions tabs">
          {[
            ["design", `Completed Design Jobs (${completedTabSets.design.length})`],
            ["production", `Completed Productions (${completedTabSets.production.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={completedTab === key}
              className={`tw-tab-btn${completedTab === key ? " is-active" : ""}`}
              onClick={() => setCompletedTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="tw-filters-row">
        <label className="tw-search-box"><Search size={17}/><input value={search} onChange={(e) => { setSearch(e.target.value); setTableSkip(0); }} placeholder="Search job number, customer or service…"/></label>
        {!sectionStages && !["completed", "defects", "audit"].includes(section) && <select aria-label="Filter by workflow state" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>{filteredStageOptions.map((value) => <option key={value} value={value}>{value === "ALL" ? "All states" : STAGE_LABELS[value]}</option>)}</select>}
        {section === "defects" && items.length > 0 && (
          <button
            type="button"
            className="tw-button primary"
            onClick={() => openDialog(items[0], { kind: "wastage" })}
          >
            + Report Defect
          </button>
        )}
        {sectionStages && <span className="tw-scope-label">{section === "design" ? "Design required: Yes" : section === "production" ? "Floor queue & waiting" : `${sectionStages.length} workflow states`}</span>}
      </div>

      {loading ? <div className="tw-skeleton-list">{[1,2,3,4].map((item) => <div key={item} className="tw-skeleton-row"><span/><span/><span/><span/></div>)}</div>
        : section === "defects" ? (
          <>
            {items.length > 0 && (
              <div style={{ padding: "12px 19px", borderBottom: "1px solid #edf2f4", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <strong style={{ fontSize: 12 }}>Quick Report Defect on Active Job:</strong>
                {items.slice(0, 6).map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    className="tw-button quiet small"
                    onClick={() => openDialog(job, { kind: "wastage" })}
                  >
                    {job.job_number} · Report Defect
                  </button>
                ))}
              </div>
            )}
            {defects.length === 0 ? (
              <div className="tw-empty"><span className="tw-empty-icon"><AlertTriangle size={24}/></span><strong>No defect reports logged</strong><span>Use Report Defect above if units are damaged or defective.</span></div>
            ) : (
              <div className="tw-table-scroll"><table className="tw-table"><thead><tr><th>Job ID</th><th>Customer / Service</th><th>Defective Qty</th><th>Cause</th><th>Status</th><th>Reported By</th><th>Time</th><th>Controls</th></tr></thead><tbody>
                {defects.slice(tableSkip, tableSkip + tableLimit).map((ev) => (
                  <tr key={ev.id}>
                    <td><strong>{ev.job_number}</strong></td>
                    <td><strong className="tw-customer-name">{ev.customer_name || "—"}</strong><span className="tw-row-meta">{ev.job_type_label || "—"}</span></td>
                    <td><strong>{ev.defective_quantity}</strong></td>
                    <td>{ev.cause}</td>
                    <td><span className="tw-stage">{ev.approval_status}</span></td>
                    <td>{ev.created_by_name || "Operator"}</td>
                    <td>{dateTime(ev.created_at)}</td>
                    <td>
                      {ev.approval_status === "PENDING" && can("manager") ? (
                        <div className="tw-row-actions">
                          <button type="button" className="tw-button primary small" onClick={() => openDialog({ id: ev.job_id, job_number: ev.job_number }, { kind: "wastage-review", action: "approve", wastageId: ev.id })}>Approve</button>
                          <button type="button" className="tw-button quiet small" onClick={() => openDialog({ id: ev.job_id, job_number: ev.job_number }, { kind: "wastage-review", action: "reject", wastageId: ev.id })}>Reject</button>
                        </div>
                      ) : <span className="tw-muted">{ev.approved_by_name ? `By ${ev.approved_by_name}` : "Logged"}</span>}
                    </td>
                  </tr>
                ))}
              </tbody></table></div>
            )}
            {defects.length > 0 && (
              <PaginationBar
                total={defects.length}
                limit={tableLimit}
                skip={tableSkip}
                onPageChange={(nextSkip) => setTableSkip(nextSkip)}
                onLimitChange={(nextSkip, nextLimit) => { setTableSkip(nextSkip); setTableLimit(nextLimit); }}
              />
            )}
          </>
        ) : section === "audit" ? (
          auditItems.filter((ev) => !search.trim() || String(ev.job_number || "").toLowerCase().includes(search.toLowerCase()) || String(ev.event_type || "").toLowerCase().includes(search.toLowerCase()) || String(ev.actor_name || "").toLowerCase().includes(search.toLowerCase())).length === 0 ? (
            <div className="tw-empty"><span className="tw-empty-icon"><ClipboardList size={24}/></span><strong>No operational activity logs found</strong><span>Workflow activities from job registration through delivery appear here.</span></div>
          ) : (() => {
            const filteredAudit = auditItems.filter((ev) => !search.trim() || String(ev.job_number || "").toLowerCase().includes(search.toLowerCase()) || String(ev.event_type || "").toLowerCase().includes(search.toLowerCase()) || String(ev.actor_name || "").toLowerCase().includes(search.toLowerCase()));
            return (
              <>
                <div className="tw-table-scroll"><table className="tw-table"><thead><tr><th>Job ID</th><th>Customer / Service</th><th>Activity</th><th>Stage Transition</th><th>Actor</th><th>Note</th><th>Timestamp</th></tr></thead><tbody>
                  {filteredAudit.slice(tableSkip, tableSkip + tableLimit).map((ev) => (
                    <tr key={ev.id}>
                      <td><strong>{ev.job_number}</strong></td>
                      <td><strong className="tw-customer-name">{ev.customer_name || "—"}</strong><span className="tw-row-meta">{ev.job_type_label || "—"}</span></td>
                      <td><span className="tw-stage">{String(ev.event_type || "").replaceAll("_", " ")}</span></td>
                      <td>{ev.from_stage || "—"} → <strong>{ev.to_stage || ev.current_stage || "—"}</strong></td>
                      <td>{ev.actor_name || "System"} <span className="tw-row-meta">{ev.actor_role || ""}</span></td>
                      <td>{ev.note || "—"}</td>
                      <td>{dateTime(ev.created_at)}</td>
                    </tr>
                  ))}
                </tbody></table></div>
                <PaginationBar
                  total={filteredAudit.length}
                  limit={tableLimit}
                  skip={tableSkip}
                  onPageChange={(nextSkip) => setTableSkip(nextSkip)}
                  onLimitChange={(nextSkip, nextLimit) => { setTableSkip(nextSkip); setTableLimit(nextLimit); }}
                />
              </>
            );
          })()
        )
        : visibleItems.length === 0 ? <div className="tw-empty"><span className="tw-empty-icon"><Boxes size={24}/></span><strong>No work orders in this tab</strong><span>Switch tabs or clear your search filter.</span><button type="button" className="tw-button quiet" onClick={() => { setSearch(""); setStageFilter("ALL"); }}>Clear filters</button></div>
          : section === "completed" && completedTab === "design" ? (
            <div className="tw-table-scroll"><table className="tw-table"><thead><tr><th>Work order</th><th>Customer / service</th><th>Production Type</th><th>Designer</th><th>Design Status</th><th>Approved / Sent</th><th>Controls</th></tr></thead><tbody>
              {visibleItems.map((job) => (
                <tr id={`tw-job-${job.id}`} key={job.id}>
                  <td><button type="button" className="tw-job-link" onClick={() => openDetail(job)}>{job.job_number}</button><span className="tw-row-meta">{job.service_category === "GARMENT" ? "Garment (6F)" : "Print (2F)"}</span></td>
                  <td><strong className="tw-customer-name">{job.customer_name || "Unnamed customer"}</strong><span className="tw-row-meta">{job.job_type_label || job.job_type || "—"}</span></td>
                  <td><span className="tw-stage">{job.production_type === "MASS_PRODUCTION" || job.sample_required === false ? "Mass Production" : "Sample"}</span></td>
                  <td>{job.designer_name || "Design Team"}</td>
                  <td><span className="tw-stage ready-to-deliver">{job.design_status || "APPROVED"}</span></td>
                  <td>{dateTime(job.design_approved_at || job.design_sent_at || job.updated_at)}</td>
                  <td><div className="tw-row-actions"><button type="button" className="tw-button quiet small" onClick={() => openDetail(job)}>Details</button></div></td>
                </tr>
              ))}
            </tbody></table></div>
          ) : section === "completed" && completedTab === "production" ? (
            <div className="tw-table-scroll"><table className="tw-table"><thead><tr><th>Work order</th><th>Customer / service</th><th>Floor</th><th>Quantity</th><th>Operator</th><th>Completed At</th><th>Current Stage</th><th>Controls</th></tr></thead><tbody>
              {visibleItems.map((job) => (
                <tr id={`tw-job-${job.id}`} key={job.id}>
                  <td><button type="button" className="tw-job-link" onClick={() => openDetail(job)}>{job.job_number}</button><span className="tw-row-meta">Updated {dateTime(job.updated_at)}</span></td>
                  <td><strong className="tw-customer-name">{job.customer_name || "Unnamed customer"}</strong><span className="tw-row-meta">{job.job_type_label || job.job_type || "—"}</span></td>
                  <td>{job.service_category === "GARMENT" ? "6th Floor (Garment)" : "2nd Floor (Printing)"}</td>
                  <td><strong>{job.approved_quantity ?? job.quantity ?? "—"}</strong> <span className="tw-row-meta">{job.unit || "units"}</span></td>
                  <td>{job.operator_name || "Floor Team"}</td>
                  <td>{dateTime(job.production_completed_at || job.updated_at)}</td>
                  <td><span className={`tw-stage ${stageClass(job.stage)}`}>{STAGE_LABELS[job.stage] || job.stage}</span></td>
                  <td><div className="tw-row-actions"><button type="button" className="tw-button quiet small" onClick={() => openDetail(job)}>Details</button></div></td>
                </tr>
              ))}
            </tbody></table></div>
          ) : <div className="tw-table-scroll"><table className="tw-table"><thead><tr><th>Work order</th><th>Customer / service</th><th>Workflow stage</th><th>Quantity</th><th>Deadline</th><th>Priority</th><th>Controls</th></tr></thead><tbody>
            {visibleItems.map((job) => {
              const dueAt = job.production_due_at || job.due_date;
              const remaining = getRemaining(dueAt, now);
              const isLate = remaining !== null && remaining <= 0 && job.stage !== "DELIVERED";
              const actions = actionsFor(job);
              return <tr id={`tw-job-${job.id}`} key={job.id}>
                <td><button type="button" className="tw-job-link" onClick={() => openDetail(job)}>{job.job_number}</button><span className="tw-row-meta">{job.service_category === "GARMENT" ? "Garment (6F)" : "Print (2F)"} · {job.design_required ? "Design Req: Yes" : "Design Req: No"}</span></td>
                <td><strong className="tw-customer-name">{job.customer_name || "Unnamed customer"}</strong><span className="tw-row-meta">{job.job_type_label || job.job_type || "—"}</span></td>
                <td><span className={`tw-stage ${stageClass(job.stage)}`}>{job.design_status === "WAITING" && job.stage === "DESIGN" ? "Design Waiting" : STAGE_LABELS[job.stage] || job.stage}</span>{job.sample_status && ["SAMPLE", "SAMPLE_REVIEW"].includes(job.stage) && <span className="tw-row-meta">Sample: {job.sample_status.toLowerCase().replaceAll("_", " ")}</span>}{job.payment_hold && <span className="tw-hold-label"><ShieldCheck size={12}/> Payment hold</span>}</td>
                <td><strong>{job.approved_quantity ?? job.quantity ?? "—"}</strong><span className="tw-row-meta">{job.unit || "units"}</span></td>
                <td><strong className={isLate ? "tw-overdue-text" : ""}>{dateTime(dueAt)}</strong>{remaining !== null && job.stage !== "DELIVERED" && <span className={`tw-row-meta ${isLate ? "tw-overdue-text" : ""}`}>{job.downtime_started_at ? "Timer paused" : formatRemaining(remaining)}</span>}</td>
                <td><span className={`tw-priority ${String(job.urgency_level || job.production_priority || job.job_priority || "medium").toLowerCase()}`}>{job.urgency_level || job.production_priority || job.job_priority || "medium"}</span></td>
                <td><div className="tw-row-actions"><button type="button" className="tw-button quiet small" onClick={() => openDetail(job)}>Details</button>{actions.map(([label, kind, run]) => <button key={label} type="button" className={`tw-button ${kind} small`} onClick={run}>{label}</button>)}{!actions.length && <span className="tw-muted">No pending action</span>}</div></td>
              </tr>;
            })}
          </tbody></table></div>}
      <footer className="tw-panel-footer"><span><Clock3 size={14}/> Operational times are shown in your local timezone.</span><span>Server state is authoritative</span></footer>
    </section>

    {timerReminder && isOperator && <div className="tw-reminder-backdrop"><div className="tw-reminder-modal"><div className="tw-modal-head"><div><span className="tw-eyebrow">PRODUCTION CHECK-IN</span><h3>Deadline reminder</h3></div><BellRing size={20}/></div><p>Review active and queued work. Select a job below to jump directly to its production card.</p><div className="tw-reminder-list">{items.filter((job) => ["MASS_QUEUE", "WAITING", "IN_PRODUCTION"].includes(job.stage)).map((job) => <button type="button" key={job.id} onClick={() => openTimerReminder(job)}><span><strong>{job.job_number}</strong><small>{job.customer_name || "Customer"} · {STAGE_LABELS[job.stage]}</small></span><span>{formatRemaining(getRemaining(job.production_due_at, now))}</span></button>)}</div><button type="button" className="tw-button primary" onClick={() => setTimerReminder(false)}>Acknowledge reminder</button></div></div>}

    {activeJob && (jobDetail || detailLoading) && !dialog && <div className="tw-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setActiveJob(null); setJobDetail(null); } }}>
      <aside className="tw-detail-panel">
        <div className="tw-detail-head"><div><span className="tw-eyebrow">WORK ORDER DETAIL</span><h2>{activeJob.job_number}</h2><p>{activeJob.customer_name}</p></div><button type="button" className="tw-icon-button" onClick={() => { setActiveJob(null); setJobDetail(null); }}><XCircle size={20}/></button></div>
        {detailLoading ? <div className="tw-empty">Loading work order history…</div> : <div className="tw-detail-body">
          <div className="tw-detail-summary"><span className={`tw-stage ${stageClass(jobDetail.job?.stage)}`}>{STAGE_LABELS[jobDetail.job?.stage] || jobDetail.job?.stage}</span><strong>{jobDetail.job?.job_type_label || jobDetail.job?.job_type}</strong><span>{jobDetail.job?.job_description || "No detailed specification recorded."}</span>{jobDetail.job?.payment_hold && <strong className="tw-overdue-text">PAYMENT HOLD: {jobDetail.job?.payment_hold_reason}</strong>}</div>
          <h3>Workflow history</h3><div className="tw-timeline">{(jobDetail.events || []).map((event) => <article key={event.id}><span className="tw-timeline-dot"/><div><strong>{String(event.event_type).replaceAll("_", " ")}</strong><p>{event.note || "No additional note"}</p><small>{event.actor_name || "System"} · {dateTime(event.created_at)}</small></div></article>)}</div>
          {can("finance") && <><h3>Payment receipts</h3>{(jobDetail.payments || []).length ? jobDetail.payments.map((payment) => <div className="tw-receipt-row" key={payment.id}><strong>{money(payment.amount)}</strong><span>{payment.payment_method} · {dateTime(payment.paid_at)}</span></div>) : <p className="tw-muted">No receipt transactions recorded.</p>}</>}
          {(jobDetail.customer_material_receipts || []).length > 0 && <><h3>Customer material receipts</h3>{jobDetail.customer_material_receipts.map((receipt) => <div className="tw-receipt-row" key={receipt.id}><div><strong>{receipt.material_name}</strong><span>{receipt.quantity_received} {receipt.unit || "units"} received · {receipt.returned_quantity} returned</span></div>{can("manager") && <button type="button" className="tw-button quiet small" onClick={() => openDialog(activeJob, { kind: "material-return", receiptId: receipt.id, returnedQuantity: receipt.returned_quantity })}>Record return</button>}</div>)}</>}
          {(jobDetail.wastage || []).length > 0 && <><h3>Quality & wastage</h3>{jobDetail.wastage.map((event) => <div className="tw-quality-item" key={event.id}><div><strong>{event.defective_quantity} defective · {event.cause}</strong><small>{event.created_by_name || "Operator"} · {dateTime(event.created_at)} · {event.approval_status}</small></div>{event.approval_status === "PENDING" && can("manager") && <div className="tw-row-actions"><button type="button" className="tw-button primary small" onClick={() => openDialog(activeJob, { kind: "wastage-review", action: "approve", wastageId: event.id, stockItemId: event.stock_item_id, replacementQuantity: event.replacement_quantity })}>Approve replacement</button><button type="button" className="tw-button quiet small" onClick={() => openDialog(activeJob, { kind: "wastage-review", action: "reject", wastageId: event.id })}>Reject</button></div>}</div>)}</>}
        </div>}
      </aside>
    </div>}

    {renderActionDialog()}
  </main>;
}

export default WorkflowDesk;
