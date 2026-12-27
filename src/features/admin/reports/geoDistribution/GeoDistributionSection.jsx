import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconMapOff } from "@tabler/icons-react";
import useAuth from "@/hooks/useAuth";

import {
  fetchCustomerDistributionAsync,
  selectDistributionResults,
  selectDistributionStatus,
  selectDistributionError,
  selectDistributionUnassignedCount,
  selectDistributionTotalCustomers,
} from "../../../../stateManagement/slices/customerReport/customerReportSlice";
import GeoDistributionMap from "./GeoDistributionMap";
import GeoDistributionTable from "./GeoDistributionTable";
import MetricSelect from "./MetricSelect";
import ViewToggle from "./ViewToggle";
import DateRangeFilter from "./DateRangeFilter";
import "./GeoDistributionSection.css";

const ADDIS_ABABA_NAME = "Addis Ababa";

export default function GeoDistributionSection() {
  const dispatch = useDispatch();
  const { role } = useAuth();
  const isAssistant = String(role || "").toLowerCase() === "assistant";
  const results = useSelector(selectDistributionResults);
  const status = useSelector(selectDistributionStatus);
  const error = useSelector(selectDistributionError);
  const unassignedCount = useSelector(selectDistributionUnassignedCount);
  const totalCustomers = useSelector(selectDistributionTotalCustomers);

  const [level, setLevel] = useState("region");
  const [parent, setParent] = useState(null);
  const [metric, setMetric] = useState("customers");
  const [dateRange, setDateRange] = useState({ startDate: "", endDate: "" });

  const loadData = useCallback(() => {
    dispatch(
      fetchCustomerDistributionAsync({
        level,
        parent: parent || undefined,
        startDate: dateRange.startDate || undefined,
        endDate: dateRange.endDate || undefined,
      }),
    );
  }, [dispatch, level, parent, dateRange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleViewChange(newLevel) {
    if (newLevel === level) return;
    setLevel(newLevel);
    setParent(newLevel === "subcity" ? ADDIS_ABABA_NAME : null);
  }

  function handlePlaceClick(place) {
    if (level === "region" && place.name === ADDIS_ABABA_NAME) {
      handleViewChange("subcity");
    }
  }

  const isLoading = status === "loading" || status === "idle";
  const isError = status === "failed";
  const isEmpty =
    status === "succeeded" &&
    totalCustomers > 0 &&
    unassignedCount === totalCustomers;

  return (
    <section className="geo-distribution-section">
      <div className="geo-distribution-section__header">
        <div>
          <h2 className="geo-distribution-section__title">
            Customer Distribution by {level === "region" ? "Region" : "Sub-City"}
          </h2>
          <p className="geo-distribution-section__subtitle">
            {level === "region"
              ? isAssistant
                ? "Where your customers and jobs come from across Ethiopia"
                : "Where your customers, jobs, and revenue come from across Ethiopia"
              : "Sub-city breakdown for Addis Ababa"}
          </p>
        </div>

        <div className="geo-distribution-section__controls">
          <ViewToggle level={level} onChange={handleViewChange} />
          <MetricSelect
            metric={isAssistant && metric === "revenue" ? "customers" : metric}
            onChange={setMetric}
            hideRevenue={isAssistant}
          />
        </div>
      </div>

      <DateRangeFilter value={dateRange} onChange={setDateRange} />

      {isLoading && (
        <div className="geo-distribution-section__body">
          <div className="geo-distribution-section__skeleton geo-distribution-section__skeleton--map" />
          <div className="geo-distribution-section__skeleton geo-distribution-section__skeleton--table" />
        </div>
      )}

      {!isLoading && isError && (
        <div className="geo-distribution-section__state">
          <IconAlertTriangle size={40} />
          <h3>Couldn't load distribution data</h3>
          <p>{typeof error === "string" ? error : "Something went wrong."}</p>
          <button type="button" onClick={loadData}>
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && isEmpty && (
        <div className="geo-distribution-section__state">
          <IconMapOff size={40} />
          <h3>No location data yet</h3>
          <p>Customers haven't been assigned to a region or sub-city.</p>
        </div>
      )}

      {!isLoading && !isError && !isEmpty && (
        <div className="geo-distribution-section__body">
          <GeoDistributionMap
            level={level}
            metric={isAssistant && metric === "revenue" ? "customers" : metric}
            results={results}
            totalCustomers={totalCustomers}
            onPlaceClick={handlePlaceClick}
            hideRevenue={isAssistant}
          />
          <GeoDistributionTable
            results={results}
            metric={isAssistant && metric === "revenue" ? "customers" : metric}
            unassignedCount={unassignedCount}
            totalCustomers={totalCustomers}
            hideRevenue={isAssistant}
          />
        </div>
      )}
    </section>
  );
}
