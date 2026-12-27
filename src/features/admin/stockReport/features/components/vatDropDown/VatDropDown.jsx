export default function VatDropDown({ setFilter, filter }) {
  return (
    <div className="stk-date-selector">
      {/* Styles form DateDropDown.css file */}
      <select
        value={filter.vat_type}
        onChange={(e) => {
          setFilter((prev) => ({ ...prev, vat_type: e.target.value }));
        }}
      >
        <option value="all">All VAT</option>
        <option value="VAT_INCLUSIVE">VAT Inclusive</option>
        <option value="VAT_EXCLUSIVE">VAT Exclusive</option>
        <option value="VAT_EXEMPT">VAT Exempt</option>
      </select>
    </div>
  );
}
