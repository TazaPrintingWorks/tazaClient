import { IconUsers, IconUserCheck, IconUserPlus } from "@tabler/icons-react";

export default function CustomerStats({ customers }) {
  const totalCustomers = customers.length;

  const advertCustomers = customers.filter(
    (c) => c.customer_type === "advert",
  ).length;

  const directCustomers = customers.filter(
    (c) => c.customer_type === "direct",
  ).length;

  return (
    <div className="stats-grid">
      <div className="stat-card">
        <IconUsers size={30} />

        <div>
          <h3>{totalCustomers}</h3>
          <p>Total Customers</p>
        </div>
      </div>

      <div className="stat-card">
        <IconUserCheck size={30} />

        <div>
          <h3>{advertCustomers}</h3>
          <p>Advert Customers</p>
        </div>
      </div>

      <div className="stat-card">
        <IconUserPlus size={30} />

        <div>
          <h3>{directCustomers}</h3>
          <p>Direct Customers</p>
        </div>
      </div>
    </div>
  );
}
