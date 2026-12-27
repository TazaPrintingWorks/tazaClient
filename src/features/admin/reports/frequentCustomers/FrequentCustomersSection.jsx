import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconChartBarOff } from "@tabler/icons-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
} from "recharts";

import {
  fetchFrequentCustomersAsync,
  selectFrequentResults,
  selectFrequentStatus,
  selectFrequentError,
} from "../../../../stateManagement/slices/customerReport/customerReportSlice";
import "./FrequentCustomersSection.css";

const BASE_FILL = "#2a78d6";
const HOVER_FILL = "#3987e5";
const AXIS_TEXT_MUTED = "#6b7280";
const AXIS_TEXT_PRIMARY = "#111827";
const GRIDLINE = "#e5e7eb";

const CHART_MARGIN = { top: 16, right: 56, left: 8, bottom: 16 };
const Y_AXIS_WIDTH = 130;
const BAR_SIZE = 18;
const NAME_TRUNCATE_LENGTH = 18;

function truncateName(name) {
  if (!name || name.length <= NAME_TRUNCATE_LENGTH) return name;
  return `${name.slice(0, NAME_TRUNCATE_LENGTH - 1)}…`;
}

function renderTopBarLabel(props) {
  const { index, x, y, width, height, value } = props;
  if (index !== 0) return null;
  return (
    <text
      x={x + width + 8}
      y={y + height / 2}
      dy={4}
      fontSize={12}
      fontWeight={600}
      fill={AXIS_TEXT_PRIMARY}
    >
      {value}
    </text>
  );
}

export default function FrequentCustomersSection() {
  const dispatch = useDispatch();
  const results = useSelector(selectFrequentResults);
  const status = useSelector(selectFrequentStatus);
  const error = useSelector(selectFrequentError);
  const [activeIndex, setActiveIndex] = useState(null);
  const [viewMode, setViewMode] = useState("chart");

  const loadData = useCallback(() => {
    dispatch(fetchFrequentCustomersAsync());
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isLoading = status === "loading" || status === "idle";
  const isError = status === "failed";
  const isEmpty = status === "succeeded" && results.length === 0;

  const chartHeight = Math.max(
    280,
    results.length * 34 + CHART_MARGIN.top + CHART_MARGIN.bottom,
  );
  const bandHeight =
    (chartHeight - CHART_MARGIN.top - CHART_MARGIN.bottom) /
    Math.max(results.length, 1);
  const activeEntry = activeIndex !== null ? results[activeIndex] : null;

  return (
    <section className="frequent-customers-section">
      <div className="frequent-customers-section__header">
        <div>
          <h2 className="frequent-customers-section__title">
            Frequent Customers
          </h2>
          <p className="frequent-customers-section__subtitle">
            Customers with repeated jobs.
          </p>
        </div>
        {!isLoading && !isError && !isEmpty && (
          <button
            type="button"
            className="frequent-customers-section__toggle"
            onClick={() =>
              setViewMode((mode) => (mode === "chart" ? "table" : "chart"))
            }
          >
            {viewMode === "chart" ? "View as table" : "View as chart"}
          </button>
        )}
      </div>

      {isLoading && <div className="frequent-customers-section__skeleton" />}

      {!isLoading && isError && (
        <div className="frequent-customers-section__state">
          <IconAlertTriangle size={40} />
          <h3>Couldn&apos;t load frequent customers</h3>
          <p>{typeof error === "string" ? error : "Something went wrong."}</p>
          <button type="button" onClick={loadData}>
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && isEmpty && (
        <div className="frequent-customers-section__state">
          <IconChartBarOff size={40} />
          <h3>No data yet</h3>
          <p>No customers with repeated jobs have been recorded yet.</p>
        </div>
      )}

      {!isLoading && !isError && !isEmpty && viewMode === "chart" && (
        <div
          className="frequent-customers-section__chart-wrap"
          style={{ height: chartHeight }}
        >
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart
              data={results}
              layout="vertical"
              margin={CHART_MARGIN}
              barCategoryGap="35%"
            >
              <CartesianGrid
                horizontal={false}
                vertical
                stroke={GRIDLINE}
              />
              <XAxis
                type="number"
                allowDecimals={false}
                domain={[0, "dataMax"]}
                tick={{ fill: AXIS_TEXT_MUTED, fontSize: 12 }}
                axisLine={{ stroke: GRIDLINE }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="customer"
                width={Y_AXIS_WIDTH}
                tickFormatter={truncateName}
                tick={{ fill: AXIS_TEXT_PRIMARY, fontSize: 12 }}
                axisLine={{ stroke: GRIDLINE }}
                tickLine={false}
                interval={0}
              />
              <Bar dataKey="jobs" radius={[0, 6, 6, 0]} barSize={BAR_SIZE}>
                {results.map((entry, index) => (
                  <Cell
                    key={`${entry.customer}-${index}`}
                    fill={activeIndex === index ? HOVER_FILL : BASE_FILL}
                  />
                ))}
                <LabelList dataKey="jobs" content={renderTopBarLabel} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          <div className="frequent-customers-section__overlay">
            {results.map((entry, index) => (
              <button
                key={`${entry.customer}-${index}`}
                type="button"
                className="frequent-customers-section__row-hit"
                style={{ top: CHART_MARGIN.top + index * bandHeight, height: bandHeight }}
                aria-label={`${entry.customer}: ${entry.jobs} jobs`}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
                onFocus={() => setActiveIndex(index)}
                onBlur={() => setActiveIndex(null)}
              />
            ))}
          </div>

          {activeEntry && (
            <div
              className="frequent-customers-section__tooltip"
              style={{
                top: CHART_MARGIN.top + activeIndex * bandHeight + bandHeight / 2,
              }}
            >
              <p className="frequent-customers-section__tooltip-label">
                {activeEntry.customer}
              </p>
              <p className="frequent-customers-section__tooltip-value">
                {activeEntry.jobs} jobs
              </p>
            </div>
          )}
        </div>
      )}

      {!isLoading && !isError && !isEmpty && viewMode === "table" && (
        <div className="frequent-customers-section__table-wrap">
          <table className="frequent-customers-section__table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Jobs</th>
              </tr>
            </thead>
            <tbody>
              {results.map((row, index) => (
                <tr key={`${row.customer}-${index}`}>
                  <td>{row.customer}</td>
                  <td>{row.jobs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
