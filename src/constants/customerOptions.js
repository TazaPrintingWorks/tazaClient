/**
 * Customer dropdown options and payload helpers.
 *
 * Review/business-rule fix:
 * - Customer type/source values are kept in arrays instead of being repeated
 *   manually across create/update forms.
 */
export const CUSTOMER_TYPE_OPTIONS = [
  { value: "direct", label: "Direct Customer" },
  { value: "advert", label: "Advert Customer" },
];

export const CUSTOMER_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export const CUSTOMER_SOURCE_OPTIONS = [
  { value: "facebook", label: "Facebook" },
  { value: "telegram", label: "Telegram" },
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "youtube", label: "YouTube" },
  { value: "x_twitter", label: "X / Twitter" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "google_ads", label: "Google Ads" },
  { value: "friend_referral", label: "Friend Referral" },
  { value: "word_of_mouth", label: "Word of Mouth" },
  { value: "other", label: "Other" },
];

// Fixed region list so the customer-distribution report can group reliably
// instead of relying on free-text city spelling. Refine against the backend's
// actual region list once it's confirmed.
export const ADDIS_ABABA_REGION = "Addis Ababa";

export const ETHIOPIA_REGION_OPTIONS = [
  { value: ADDIS_ABABA_REGION, label: "Addis Ababa" },
  { value: "Afar", label: "Afar" },
  { value: "Amhara", label: "Amhara" },
  { value: "Benishangul-Gumuz", label: "Benishangul-Gumuz" },
  { value: "Dire Dawa", label: "Dire Dawa" },
  { value: "Gambela", label: "Gambela" },
  { value: "Harari", label: "Harari" },
  { value: "Oromia", label: "Oromia" },
  { value: "Sidama", label: "Sidama" },
  { value: "SNNPR", label: "SNNPR" },
  { value: "Somali", label: "Somali" },
  { value: "Tigray", label: "Tigray" },
];

// Only shown/relevant when region === Addis Ababa, matching the report's
// sub-city drill-down.
export const ADDIS_ABABA_SUBCITY_OPTIONS = [
  { value: "Addis Ketema", label: "Addis Ketema" },
  { value: "Akaky Kaliti", label: "Akaky Kaliti" },
  { value: "Arada", label: "Arada" },
  { value: "Bole", label: "Bole" },
  { value: "Gullele", label: "Gullele" },
  { value: "Kirkos", label: "Kirkos" },
  { value: "Kolfe Keranio", label: "Kolfe Keranio" },
  { value: "Lemi Kura", label: "Lemi Kura" },
  { value: "Lideta", label: "Lideta" },
  { value: "Nifas Silk-Lafto", label: "Nifas Silk-Lafto" },
  { value: "Yeka", label: "Yeka" },
];

export const EMPTY_CUSTOMER_FORM = {
  full_name: "",
  phone: "",
  email: "",
  customer_type: "direct",
  customer_source: "",
  referrer_name: "",
  advert_company_name: "",
  region: "",
  city: "",
  sub_city: "",
  woreda: "",
  kebele: "",
  address_note: "",
};

export const normalizeCustomerPayload = (formData) => ({
  full_name: formData.full_name?.trim(),
  phone: formData.phone?.trim(),
  email: formData.email?.trim() || null,
  customer_type: formData.customer_type,
  customer_source:
    formData.customer_type === "direct"
      ? formData.customer_source || null
      : null,
  advert_company_name:
    formData.customer_type === "advert"
      ? formData.advert_company_name?.trim() || null
      : null,
  referrer_name: formData.referrer_name?.trim() || null,
  region: formData.region || null,
  city: formData.city?.trim() || null,
  sub_city:
    formData.region === ADDIS_ABABA_REGION ? formData.sub_city || null : null,
  woreda: formData.woreda?.trim() || null,
  kebele: formData.kebele?.trim() || null,
  address_note: formData.address_note?.trim() || null,
});
