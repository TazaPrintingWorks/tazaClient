import { formatCompactNumber } from "../../../utils/formatCompactNumber";

export const CUSTOMER_TYPE_OPTIONS = [
  { value: "", label: "All Types" },
  { value: "advert", label: "Advert" },
  { value: "direct", label: "Direct" },
];

export const CUSTOMER_SOURCE_OPTIONS = [
  { value: "", label: "All Sources" },
  { value: "facebook", label: "Facebook" },
  { value: "telegram", label: "Telegram" },
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "youtube", label: "YouTube" },
  { value: "x_twitter", label: "X / Twitter" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "word_of_mouth", label: "Word Of Mouth" },
  { value: "friend_referral", label: "Friend Referral" },
  { value: "google_ads", label: "Google Ads" },
  { value: "other", label: "Other" },
];

export const CUSTOMER_STATUS_OPTIONS = [
  { value: "", label: "All Status" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export const DEFAULT_CUSTOMER_FORM = {
  customer_number: "",
  full_name: "",
  phone: "",
  email: "",
  customer_type: "advert",
  customer_source: "",
  referrer_name: "",
  advert_company_name: "",
  region: "",
  city: "Addis Ababa",
  sub_city: "",
  woreda: "",
  kebele: "",
  address_note: "",
  status: "active",
  is_active: true,
  created_by: "",
};

export const toList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.list)) return payload.list;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.records)) return payload.records;
  return [];
};

export const normalizeText = (value) =>
  String(value ?? "")
    .trim()
    .replaceAll("-", "_")
    .replaceAll(" ", "_")
    .toLowerCase();

export const prettifyText = (value, fallback = "-") => {
  if (value === null || value === undefined || value === "") return fallback;

  return String(value)
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

export const formatCurrency = (value) =>
  `ETB ${formatCompactNumber(value, { decimals: 1 })}`;

export const formatDateOnly = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const getCustomerId = (customer) =>
  customer?.id ??
  customer?.uuid ??
  customer?.customer_uuid ??
  customer?.customerUuid;

export const getCustomerNumber = (customer) => {
  const raw =
    customer?.customer_id ??
    customer?.customerId ??
    customer?.customer_number ??
    customer?.customerNumber ??
    customer?.customer_no ??
    customer?.customerNo ??
    customer?.code ??
    getCustomerId(customer) ??
    "-";
  if (/NaN/i.test(String(raw))) {
    return customer?.id ? `ID-${String(customer.id).slice(0, 8)}` : "-";
  }
  return raw;
};

export const getFullName = (customer) =>
  customer?.full_name ??
  customer?.fullName ??
  customer?.name ??
  customer?.customer_name ??
  customer?.customerName ??
  "-";

export const getPhone = (customer) =>
  customer?.phone ??
  customer?.phone_number ??
  customer?.phoneNumber ??
  customer?.mobile ??
  "-";

export const getEmail = (customer) => customer?.email ?? "-";

export const getCustomerType = (customer) =>
  normalizeText(
    customer?.customer_type ?? customer?.customerType ?? customer?.type ?? "",
  );

export const getCustomerSource = (customer) =>
  normalizeText(
    customer?.referral_source ??
      customer?.referralSource ??
      customer?.customer_source ??
      customer?.customerSource ??
      customer?.source ??
      "",
  );

export const getReferrerName = (customer) =>
  customer?.referrer_name ?? customer?.referrerName ?? "-";

export const getAdvertCompanyName = (customer) =>
  customer?.advert_company_name ?? customer?.advertCompanyName ?? "-";

export const getReferralDisplay = (customer) => {
  if (getCustomerType(customer) === "advert") {
    return customer?.advert_company_name || customer?.advertCompanyName || "-";
  }

  const source = getCustomerSource(customer);
  return source ? prettifyText(source) : "-";
};

export const getReferralTooltip = (customer) => {
  const display = getReferralDisplay(customer);
  const referrer = customer?.referrer_name || customer?.referrerName;
  if (!referrer) return display;

  const referrerLabel =
    getCustomerType(customer) === "advert" ? "Contact person" : "Referred by";
  return display === "-"
    ? `${referrerLabel}: ${referrer}`
    : `${display} — ${referrerLabel}: ${referrer}`;
};

export const getCity = (customer) =>
  customer?.city ?? customer?.city_name ?? customer?.cityName ?? "Addis Ababa";

export const getSubCity = (customer) =>
  customer?.sub_city ??
  customer?.subCity ??
  customer?.subcity ??
  customer?.location ??
  "-";

export const getWoreda = (customer) =>
  customer?.woreda ?? customer?.woreda_name ?? customer?.woredaName ?? "-";

export const getKebele = (customer) =>
  customer?.kebele ?? customer?.kebele_name ?? customer?.kebeleName ?? "-";

export const getAddressNote = (customer) =>
  customer?.address_note ??
  customer?.addressNote ??
  customer?.address ??
  customer?.location_note ??
  customer?.locationNote ??
  "-";

export const getTotalJobs = (customer) =>
  toNumber(
    customer?.total_jobs ??
      customer?.totalJobs ??
      customer?.total_job ??
      customer?.totalJob ??
      customer?.jobs_count ??
      customer?.jobsCount ??
      0,
  );

export const getTotalRevenue = (customer) =>
  toNumber(
    customer?.total_revenue ??
      customer?.totalRevenue ??
      customer?.total_spent ??
      customer?.totalSpent ??
      customer?.customer_value ??
      customer?.customerValue ??
      customer?.revenue ??
      0,
  );

export const getOutstandingBalance = (customer) =>
  toNumber(
    customer?.outstanding_balance ??
      customer?.outstandingBalance ??
      customer?.pending_amount ??
      customer?.pendingAmount ??
      customer?.balance ??
      customer?.remaining_amount ??
      customer?.remainingAmount ??
      0,
  );

export const getPaidAmount = (customer) =>
  toNumber(
    customer?.paid_amount ??
      customer?.paidAmount ??
      customer?.total_paid ??
      customer?.totalPaid ??
      getTotalRevenue(customer) - getOutstandingBalance(customer),
  );

export const getLastJob = (customer) =>
  customer?.last_job ??
  customer?.lastJob ??
  customer?.latest_job ??
  customer?.latestJob ??
  "-";

export const getCustomerSince = (customer) =>
  customer?.customer_since ??
  customer?.customerSince ??
  customer?.created_at ??
  customer?.createdAt ??
  "-";

export const getCreatedAt = (customer) =>
  customer?.created_at ?? customer?.createdAt ?? "-";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getCreatedBy = (customer) => {
  const candidate =
    customer?.created_by_name ??
    customer?.createdByName ??
    customer?.creator?.full_name ??
    customer?.creator?.name ??
    customer?.created_by_email ??
    customer?.created_by ??
    customer?.createdBy ??
    "-";
  if (UUID_PATTERN.test(String(candidate || "").trim())) {
    return "System Admin";
  }
  return candidate;
};

export const isCustomerActive = (customer) => {
  if (customer?.is_active === false || customer?.active === false) return false;

  const status = normalizeText(
    customer?.status ?? customer?.account_status ?? "active",
  );
  return (
    status !== "inactive" && status !== "deactivated" && status !== "disabled"
  );
};

export const getStatusLabel = (customer) =>
  isCustomerActive(customer) ? "Active" : "Inactive";

export const getCustomerStats = (customers) => {
  const totalCustomers = customers.length;
  const advertCustomers = customers.filter(
    (customer) => getCustomerType(customer) === "advert",
  ).length;
  const directCustomers = customers.filter(
    (customer) => getCustomerType(customer) === "direct",
  ).length;
  const activeCustomers = customers.filter(isCustomerActive).length;
  const inactiveCustomers = totalCustomers - activeCustomers;

  return {
    totalCustomers,
    advertCustomers,
    directCustomers,
    activeCustomers,
    inactiveCustomers,
  };
};

export const filterCustomers = (customers, filters) => {
  const name = normalizeText(filters.name);
  const phone = normalizeText(filters.phone);
  const customerType = normalizeText(filters.customerType);
  const referralSource = normalizeText(filters.referralSource);
  const subCity = normalizeText(filters.subCity);
  const status = normalizeText(filters.status);

  return customers.filter((customer) => {
    const matchesName =
      !name || normalizeText(getFullName(customer)).includes(name);
    const matchesPhone =
      !phone || normalizeText(getPhone(customer)).includes(phone);
    const matchesType =
      !customerType || getCustomerType(customer) === customerType;

    // this will be based on the referral source filter
    // because the referral source filter is based on the customer type
    const matchesSource =
      !referralSource ||
      (getCustomerType(customer) === "advert"
        ? normalizeText(getAdvertCompanyName(customer)).includes(referralSource)
        : getCustomerSource(customer) === referralSource);

    const matchesSubCity =
      !subCity || normalizeText(getSubCity(customer)).includes(subCity);
    const matchesStatus =
      !status || normalizeText(getStatusLabel(customer)) === status;

    return (
      matchesName &&
      matchesPhone &&
      matchesType &&
      matchesSource &&
      matchesSubCity &&
      matchesStatus
    );
  });
};

const clean = (value) => {
  if (value === undefined || value === null) return undefined;
  const next = String(value).trim();
  return next === "" ? undefined : next;
};

const REGION_DB_TO_LABEL = {
  ADDIS_ABABA: "Addis Ababa",
  AFAR: "Afar",
  AMHARA: "Amhara",
  BENISHANGUL_GUMUZ: "Benishangul-Gumuz",
  DIRE_DAWA: "Dire Dawa",
  GAMBELA: "Gambela",
  HARARI: "Harari",
  OROMIA: "Oromia",
  SIDAMA: "Sidama",
  SNNPR: "SNNPR",
  SOMALI: "Somali",
  TIGRAY: "Tigray",
};

const normalizeRegionLabel = (value) => {
  if (!value) return "";
  const trimmed = String(value).trim();
  return REGION_DB_TO_LABEL[trimmed.toUpperCase()] || trimmed;
};

export const buildCustomerPayload = (formData) => {
  const customerType = normalizeText(formData.customer_type) || "direct";

  const payload = {
    full_name: clean(formData.full_name),
    phone: clean(formData.phone),
    email: clean(formData.email) ?? null,
    customer_type: customerType,
    referrer_name: clean(formData.referrer_name) ?? null,
    region: clean(formData.region) ?? null,
    city: clean(formData.city) ?? null,
    sub_city:
      normalizeRegionLabel(formData.region) === "Addis Ababa"
        ? clean(formData.sub_city) ?? null
        : clean(formData.sub_city) ?? null,
    woreda: clean(formData.woreda) ?? null,
    kebele: clean(formData.kebele) ?? null,
    address_note: clean(formData.address_note) ?? null,
  };

  if (customerType === "advert") {
    payload.advert_company_name = clean(formData.advert_company_name) ?? null;
    payload.customer_source = null;
  } else {
    payload.customer_source = clean(formData.customer_source) ?? null;
    payload.advert_company_name = null;
  }

  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) delete payload[key];
  });

  return payload;
};

export const mapCustomerToForm = (customer = {}) => ({
  ...DEFAULT_CUSTOMER_FORM,
  customer_number:
    getCustomerNumber(customer) === "-" ? "" : getCustomerNumber(customer),
  full_name: getFullName(customer) === "-" ? "" : getFullName(customer),
  phone: getPhone(customer) === "-" ? "" : getPhone(customer),
  email: getEmail(customer) === "-" ? "" : getEmail(customer),
  customer_type: getCustomerType(customer) || "advert",
  customer_source: getCustomerSource(customer),
  referrer_name:
    getReferrerName(customer) === "-" ? "" : getReferrerName(customer),
  advert_company_name:
    getAdvertCompanyName(customer) === "-"
      ? ""
      : getAdvertCompanyName(customer),
  region: normalizeRegionLabel(customer?.region),
  city: customer?.city ?? "",
  sub_city: getSubCity(customer) === "-" ? "" : getSubCity(customer),
  woreda: getWoreda(customer) === "-" ? "" : getWoreda(customer),
  kebele: getKebele(customer) === "-" ? "" : getKebele(customer),
  address_note:
    getAddressNote(customer) === "-" ? "" : getAddressNote(customer),
  status: isCustomerActive(customer) ? "active" : "inactive",
  is_active: isCustomerActive(customer),
  created_by: getCreatedBy(customer) === "-" ? "" : getCreatedBy(customer),
});
