import { useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconChartPie } from "@tabler/icons-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "recharts";

import {
  fetchCustomerTypeAnalysisAsync,
  selectCustomerTypeResults,
  selectCustomerTypeStatus,
  selectCustomerTypeError,
} from "../../../../stateManagement/slices/customerReport/customerReportSlice";
import "./CustomerTypeAnalysisSection.css";

const SLICE_COLORS = {
  advert: "#2a78d6",
  direct: "#1baf7a",
};

function getSliceColor(name) {
  return SLICE_COLORS[String(name || "").trim().toLowerCase()] || "#898781";
}

function renderSliceLabel({ name, percent }) {
  return `${name} ${(percent * 100).toFixed(0)}%`;
}

function CustomTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0].payload;
  const percent = total > 0 ? ((value / total) * 100).toFixed(1) : "0.0";
  return (
    <div className="customer-type-section__tooltip">
      <p className="customer-type-section__tooltip-label">{name}</p>
      <p className="customer-type-section__tooltip-value">
        {value} customers ({percent}%)
      </p>
    </div>
  );
}

export default function CustomerTypeAnalysisSection() {
  const dispatch = useDispatch();
  const results = useSelector(selectCustomerTypeResults);
  const status = useSelector(selectCustomerTypeStatus);
  const error = useSelector(selectCustomerTypeError);

  const loadData = useCallback(() => {
    dispatch(fetchCustomerTypeAnalysisAsync());
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isLoading = status === "loading" || status === "idle";
  const isError = status === "failed";
  const total = results.reduce((sum, item) => sum + (item.value || 0), 0);
  const isEmpty = status === "succeeded" && total === 0;

  return (
    <section className="customer-type-section">
      <div className="customer-type-section__header">
        <h2 className="customer-type-section__title">
          Advert vs Direct Customers
        </h2>
        <p className="customer-type-section__subtitle">
          Customer type breakdown.
        </p>
      </div>

      {isLoading && <div className="customer-type-section__skeleton" />}

      {!isLoading && isError && (
        <div className="customer-type-section__state">
          <IconAlertTriangle size={40} />
          <h3>Couldn&apos;t load customer type data</h3>
          <p>{typeof error === "string" ? error : "Something went wrong."}</p>
          <button type="button" onClick={loadData}>
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && isEmpty && (
        <div className="customer-type-section__state">
          <IconChartPie size={40} />
          <h3>No data yet</h3>
          <p>No customers have been recorded for this period.</p>
        </div>
      )}

      {!isLoading && !isError && !isEmpty && (
        <div className="customer-type-section__body">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={results}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label={renderSliceLabel}
                labelLine
              >
                {results.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={getSliceColor(entry.name)}
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip total={total} />} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
