import { useState } from "react";
import { useToast } from "@/hooks/useToast";
import axiosInstance from "../../../api/axiosInstance";
import "./ReportExportToolbar.css";

const todayAddis = () => {
  const items = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type) => items.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};

const PRESET_TO_PERIOD = {
  all: "all",
  today: "daily",
  this_week: "weekly",
  this_month: "monthly",
  this_year: "yearly",
  last_7_days: "last_7_days",
  last_30_days: "last_30_days",
  last_90_days: "last_90_days",
};

export default function ReportExportToolbar({ domain = "finance", preset }) {
  const [manualPeriod, setManualPeriod] = useState(null);
  const [lastPreset, setLastPreset] = useState(preset);
  if (preset !== lastPreset) {
    setLastPreset(preset);
    setManualPeriod(null);
  }

  const period =
    manualPeriod ||
    (preset ? PRESET_TO_PERIOD[String(preset).toLowerCase()] || "all" : "daily");

  const [date, setDate] = useState(todayAddis());
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();

  const download = async (format) => {
    setBusy(true);
    try {
      const params = period === "all" ? { period, format } : { period, date, format };
      const res = await axiosInstance.get(`/reports/export/${domain}`, {
        params,
        responseType: "blob",
      });
      const contentType = String(res.headers?.["content-type"] || "");
      const expectedMime = format === "pdf" ? "application/pdf" : "spreadsheetml";
      if (!contentType.includes(expectedMime)) {
        throw new Error(
          "The API did not return a valid report file. Confirm the updated backend server is running.",
        );
      }
      const blob = new Blob([res.data], {
        type:
          format === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      if (!blob.size) {
        throw new Error("Generated report file is empty.");
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const dateTag = period === "all" ? "all" : date;
      a.download = `Taza-${domain}-${period}-${dateTag}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
      showToast(
        "success",
        `${domain[0].toUpperCase() + domain.slice(1)} (${period.replaceAll("_", " ")}) ${format.toUpperCase()} report downloaded.`,
      );
    } catch (e) {
      let message = e.response?.data?.detail;
      if (e.response?.data instanceof Blob) {
        try {
          message = JSON.parse(await e.response.data.text()).detail;
        } catch {
          /* keep fallback message */
        }
      }
      const restartHint =
        e.response?.status === 404
          ? " Report endpoint missing: restart the updated Node.js server and check /api/v1/reports/export/health."
          : "";
      showToast("error", `${message || e.message || "Report export failed."}${restartHint}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ita-export-toolbar">
      <strong>{domain[0].toUpperCase() + domain.slice(1)} report export</strong>
      <label>
        Period{" "}
        <select
          value={period}
          onChange={(e) => setManualPeriod(e.target.value)}
        >
          <option value="all">All Time</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
          <option value="last_7_days">Last 7 Days</option>
          <option value="last_30_days">Last 30 Days</option>
          <option value="last_90_days">Last 90 Days</option>
        </select>
      </label>
      {period !== "all" && (
        <label>
          Period containing{" "}
          <input
            aria-label="Report reference date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      )}
      <button
        type="button"
        disabled={busy || (period !== "all" && !date)}
        onClick={() => download("pdf")}
      >
        {busy ? "Exporting..." : "Export PDF"}
      </button>
      <button
        type="button"
        disabled={busy || (period !== "all" && !date)}
        onClick={() => download("xlsx")}
      >
        {busy ? "Exporting..." : "Export Excel"}
      </button>
    </div>
  );
}
