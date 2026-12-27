import { useState } from "react";
import { IconSearch } from "@tabler/icons-react";

export default function CustomerSearch({ onSearch }) {
  const [search, setSearch] = useState("");

  const handleSearch = (e) => {
    const value = e.target.value;

    setSearch(value);

    onSearch({
      full_name: value,
    });
  };

  return (
    <div className="search-container">
      <IconSearch size={18} />

      <input
        type="text"
        placeholder="Search customer..."
        value={search}
        onChange={handleSearch}
      />
    </div>
  );
}
