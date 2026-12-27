import ReportExportToolbar from "../finance/ReportExportToolbar";
import GeoDistributionSection from "./geoDistribution/GeoDistributionSection";
import CustomerTypeAnalysisSection from "./customerTypeAnalysis/CustomerTypeAnalysisSection";
import TopRevenueCustomersSection from "./topRevenueCustomers/TopRevenueCustomersSection";
import FrequentCustomersSection from "./frequentCustomers/FrequentCustomersSection";
import DashboardStatsStrip from "./dashboardStats/DashboardStatsStrip";
import ReminderListSection from "./reminderList/ReminderListSection";
import PageHeader from "@/component/pageHeader/PageHeader";
import Loader from "@/component/Loader/Loader";
import useInitialPageLoader from "@/hooks/useInitialPageLoader";

export default function CustomerReport() {
  const pagePreloading = useInitialPageLoader();

  return (
    <div className="page-loader-host"
      style={{
        display: "flex",
        gap: 10,
        flexDirection: "column",
      }}
    >
      {pagePreloading && <Loader />}
      <PageHeader
        title="Customer Report"
        breadcrumbs={[
          { label: "Report", href: "/reports/customer" },
          { label: "Customer", href: "/reports/customer" },
        ]}
      />

      <ReportExportToolbar domain="customer" />
      <DashboardStatsStrip />

      <CustomerTypeAnalysisSection />
      <GeoDistributionSection />
      <TopRevenueCustomersSection />
      <FrequentCustomersSection />
      <ReminderListSection />
    </div>
  );
}
