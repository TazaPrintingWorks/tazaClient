/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useRef, useMemo } from "react";
import { FiUser, FiSearch, FiChevronDown, FiX, FiCheck, FiUserPlus } from "react-icons/fi";
import { useSelector } from "react-redux";
import axios from "axios";
import { selectMachinesData } from "@/stateManagement/slices/machine/machinesSlice";
import axiosInstance from "@/api/axiosInstance";
import customerService from "@/services/customerService";
import { useToast } from "@/hooks/useToast";
import { getApiErrorMessage, isValidEthiopianPhone, PHONE_VALIDATION_MESSAGE, sanitizePhoneInput } from "@/utils/phoneInput";
import Field from "../components/Field";
import ENDPOINTS from "@/constants/endpoints";
import "./CustomerAndMachinePage.css";

export default function CustomerAndMachinePage({
  register,
  errors,
  setValue,
  watch,
  initialCustomer = null,
  initialMachine = null,
  customerOnly = false,
}) {
  const reduxMachinesData = useSelector(selectMachinesData);
  const reduxMachines = useMemo(
    () => reduxMachinesData || [],
    [reduxMachinesData],
  );

  // Form state tracking
  const selectedCustomerId = watch("customer_id");
  const selectedMachineId = watch("machine_id");

  /* ------------------------------------------------------------------ */
  /* CUSTOMER SEARCH STATE                                              */
  /* ------------------------------------------------------------------ */
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerOptions, setCustomerOptions] = useState([]);
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [customerLoading, setCustomerLoading] = useState(false);
  // Seed from the job being edited so the picker shows the right customer
  // even if that customer isn't in the first page of search results.
  const [selectedCustomerObj, setSelectedCustomerObj] = useState(
    initialCustomer?.id === selectedCustomerId ? initialCustomer : null,
  );
  const customerDropdownRef = useRef(null);

  /* ------------------------------------------------------------------ */
  /* MACHINE SEARCH STATE                                               */
  /* ------------------------------------------------------------------ */
  const [machineSearch, setMachineSearch] = useState("");
  const [machineOptions, setMachineOptions] = useState(reduxMachines);
  const [isMachineOpen, setIsMachineOpen] = useState(false);
  const [machineLoading, setMachineLoading] = useState(false);
  const [selectedMachineObj, setSelectedMachineObj] = useState(
    initialMachine?.id === selectedMachineId ? initialMachine : null,
  );
  const machineDropdownRef = useRef(null);

  // Re-seed selected objects if the edited item changes (e.g. modal reused
  // for a different job without unmounting) or the underlying id changes.
  useEffect(() => {
    if (initialCustomer?.id === selectedCustomerId) {
      setSelectedCustomerObj(initialCustomer);
    }
  }, [initialCustomer, selectedCustomerId]);

  useEffect(() => {
    if (initialMachine?.id === selectedMachineId) {
      setSelectedMachineObj(initialMachine);
    }
  }, [initialMachine, selectedMachineId]);

  // Sync initial Redux machines state
  useEffect(() => {
    if (reduxMachines.length && !machineSearch) {
      setMachineOptions(reduxMachines);
    }
  }, [reduxMachines, machineSearch]);

  // Handle outside clicks for both dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        customerDropdownRef.current &&
        !customerDropdownRef.current.contains(event.target)
      ) {
        setIsCustomerOpen(false);
      }
      if (
        machineDropdownRef.current &&
        !machineDropdownRef.current.contains(event.target)
      ) {
        setIsMachineOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* ------------------------------------------------------------------ */
  /* API SEARCH: CUSTOMERS (with CancelToken)                           */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    setCustomerLoading(true);
    const cancelTokenSource = axios.CancelToken.source();

    const delayDebounceFn = setTimeout(async () => {
      try {
        const response = await axiosInstance.get(ENDPOINTS.CUSTOMERS.LIST, {
          params: {
            page: 1,
            itemPerPage: 10,
            ...(customerSearch.trim() && { search: customerSearch }),
          },
          cancelToken: cancelTokenSource.token,
        });

        if (response.data?.items) {
          setCustomerOptions(response.data.items);
        }
      } catch (error) {
        if (!axios.isCancel(error)) {
          console.error("Error fetching customers:", error);
        }
      } finally {
        setCustomerLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(delayDebounceFn);
      cancelTokenSource.cancel("Component unmounted or search query changed");
    };
  }, [customerSearch]);

  /* ------------------------------------------------------------------ */
  /* API SEARCH: MACHINES (with CancelToken)                            */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!machineSearch.trim()) {
      setMachineOptions(reduxMachines);
      setMachineLoading(false);
      return;
    }

    setMachineLoading(true);
    const cancelTokenSource = axios.CancelToken.source();

    const delayDebounceFn = setTimeout(async () => {
      try {
        const response = await axiosInstance.get(ENDPOINTS.MACHINES.BASE, {
          params: {
            page: 1,
            itemPerPage: 10,
            search: machineSearch,
          },
          cancelToken: cancelTokenSource.token,
        });

        if (response.data?.list) {
          setMachineOptions(response.data.list);
        }
      } catch (error) {
        if (!axios.isCancel(error)) {
          console.error("Error fetching machines:", error);
        }
      } finally {
        setMachineLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(delayDebounceFn);
      cancelTokenSource.cancel("Component unmounted or search query changed");
    };
  }, [machineSearch, reduxMachines]);

  /* ------------------------------------------------------------------ */
  /* SELECTION DISPLAY PERSISTENCE                                      */
  /* ------------------------------------------------------------------ */
  // If a search result matching the current id comes in, prefer it (it's
  // fresher than the seeded initial object). Otherwise keep whatever is
  // already selected (seeded initial object or a manual pick) rather than
  // wiping it out just because it's absent from the current options page.
  useEffect(() => {
    if (selectedCustomerId) {
      const found = customerOptions.find((c) => c.id === selectedCustomerId);
      if (found) setSelectedCustomerObj(found);
    } else {
      setSelectedCustomerObj(null);
    }
  }, [selectedCustomerId, customerOptions]);

  useEffect(() => {
    if (selectedMachineId) {
      const found =
        machineOptions.find((m) => m.id === selectedMachineId) ||
        reduxMachines.find((m) => m.id === selectedMachineId);
      if (found) setSelectedMachineObj(found);
    } else {
      setSelectedMachineObj(null);
    }
  }, [selectedMachineId, machineOptions, reduxMachines]);

  /* ------------------------------------------------------------------ */
  /* HANDLERS                                                           */
  /* ------------------------------------------------------------------ */
  const handleSelectCustomer = (customer) => {
    setSelectedCustomerObj(customer);
    setValue("customer_id", customer.id, { shouldValidate: true });
    setIsCustomerOpen(false);
    setCustomerSearch("");
  };

  const handleClearCustomer = (e) => {
    e.stopPropagation();
    setSelectedCustomerObj(null);
    setValue("customer_id", "", { shouldValidate: true });
    setCustomerSearch("");
  };

  const handleSelectMachine = (machine) => {
    setSelectedMachineObj(machine);
    setValue("machine_id", machine.id, { shouldValidate: true });
    setIsMachineOpen(false);
    setMachineSearch("");
  };

  const handleClearMachine = (e) => {
    e.stopPropagation();
    setSelectedMachineObj(null);
    setValue("machine_id", "", { shouldValidate: true });
    setMachineSearch("");
  };

  const { showToast } = useToast();
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [quickCreating, setQuickCreating] = useState(false);
  const [quickCustomer, setQuickCustomer] = useState({
    full_name: "",
    phone: "",
    customer_type: "direct",
    city: "",
  });

  const handleQuickCreateCustomer = async () => {
    if (!quickCustomer.full_name.trim()) {
      showToast("error", "Customer full name is required.");
      return;
    }
    if (!isValidEthiopianPhone(quickCustomer.phone)) {
      showToast("error", PHONE_VALIDATION_MESSAGE);
      return;
    }
    try {
      setQuickCreating(true);
      const created = await customerService.createCustomer({
        full_name: quickCustomer.full_name.trim(),
        phone: quickCustomer.phone.trim(),
        customer_type: quickCustomer.customer_type,
        city: quickCustomer.city.trim() || null,
      });
      if (created?.id) {
        setCustomerOptions((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
        handleSelectCustomer(created);
        setQuickCreateOpen(false);
        setQuickCustomer({ full_name: "", phone: "", customer_type: "direct", city: "" });
        showToast("success", `Customer "${created.full_name}" added and selected.`);
      }
    } catch (error) {
      showToast("error", getApiErrorMessage(error, "Could not create customer."));
    } finally {
      setQuickCreating(false);
    }
  };

  return (
    <div className="jobOrderModal-stepContent">
      <div className="jobOrderModal-sectionHeading" style={{ justifyContent: "space-between", width: "100%" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <FiUser className="jobOrderModal-sectionIcon" />
          <span>CUSTOMER DETAILS</span>
        </span>
        {customerOnly && (
          <button
            type="button"
            className="jobOrderModal-btnGhost"
            style={{
              padding: "4px 10px",
              fontSize: "11px",
              borderRadius: "6px",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              minHeight: "28px",
            }}
            onClick={() => setQuickCreateOpen((v) => !v)}
          >
            <FiUserPlus size={13} />
            {quickCreateOpen ? "Close Quick Add" : "Quick Add Client"}
          </button>
        )}
      </div>

      {customerOnly && quickCreateOpen && (
        <div
          className="ita-quick-add-customer-box"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "8px",
            padding: "10px",
            borderRadius: "8px",
            border: "1px dashed var(--border, #cbd5e1)",
            marginBottom: "8px",
          }}
        >
          <input
            type="text"
            className="jobOrderModal-input"
            placeholder="Full Name *"
            value={quickCustomer.full_name}
            onChange={(e) => setQuickCustomer((p) => ({ ...p, full_name: e.target.value }))}
          />
          <input
            type="text"
            className="jobOrderModal-input"
            placeholder="Phone (09...) *"
            value={quickCustomer.phone}
            onChange={(e) =>
              setQuickCustomer((p) => ({ ...p, phone: sanitizePhoneInput(e.target.value) }))
            }
          />
          <select
            className="jobOrderModal-select"
            value={quickCustomer.customer_type}
            onChange={(e) => setQuickCustomer((p) => ({ ...p, customer_type: e.target.value }))}
          >
            <option value="direct">Direct</option>
            <option value="advert">Advert</option>
          </select>
          <input
            type="text"
            className="jobOrderModal-input"
            placeholder="City (optional)"
            value={quickCustomer.city}
            onChange={(e) => setQuickCustomer((p) => ({ ...p, city: e.target.value }))}
          />
          <button
            type="button"
            className="jobOrderModal-btn jobOrderModal-btnPrimary"
            disabled={quickCreating}
            onClick={handleQuickCreateCustomer}
            style={{ minHeight: "36px" }}
          >
            {quickCreating ? "Adding..." : "Save & Select"}
          </button>
        </div>
      )}

      {/* -------------------------------------------------------------- */}
      {/* Customer Searchable Dropdown                                   */}
      {/* -------------------------------------------------------------- */}
      <div className="ita-customer-name-phone">
      <Field label="Customer Name" error={errors.customer_id} htmlFor="customer_id">
        <input type="hidden" {...register("customer_id")} />

        <div className="searchableSelect-container" ref={customerDropdownRef}>
          <div
            className={`searchableSelect-trigger ${
              errors.customer_id ? "jobOrderModal-inputError" : ""
            }`}
            onClick={() => setIsCustomerOpen(!isCustomerOpen)}
          >
            {selectedCustomerObj ? (
              <div className="searchableSelect-selectedValue">
                <span>
                  {selectedCustomerObj.full_name || selectedCustomerObj.name}
                </span>
                <FiX
                  className="searchableSelect-clearIcon"
                  onClick={handleClearCustomer}
                />
              </div>
            ) : (
              <span className="searchableSelect-placeholder">
                Select or search customer...
              </span>
            )}
            <FiChevronDown className="searchableSelect-arrowIcon" />
          </div>

          {isCustomerOpen && (
            <div className="searchableSelect-dropdown">
              <div className="searchableSelect-searchBox">
                <FiSearch className="searchableSelect-searchIcon" />
                <input
                  type="text"
                  className="searchableSelect-input"
                  placeholder="Type customer name or phone..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  autoFocus
                />
              </div>

              <ul className="searchableSelect-list">
                {customerLoading ? (
                  <li className="searchableSelect-stateMessage">
                    Searching customers...
                  </li>
                ) : customerOptions.length > 0 ? (
                  customerOptions.map((customer) => {
                    const isSelected = customer.id === selectedCustomerId;
                    return (
                      <li
                        key={customer.id}
                        className={`searchableSelect-option ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() => handleSelectCustomer(customer)}
                      >
                        <div className="searchableSelect-optionText">
                          <span className="searchableSelect-name">
                            {customer.full_name || customer.name}
                          </span>
                          {customer.phone && (
                            <span className="searchableSelect-code">
                              ({customer.phone})
                            </span>
                          )}
                        </div>
                        {isSelected && (
                          <FiCheck className="searchableSelect-checkIcon" />
                        )}
                      </li>
                    );
                  })
                ) : (
                  <li className="searchableSelect-stateMessage">
                    No customers found
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </Field>

      {customerOnly && <Field label="Phone Number" htmlFor="selected_customer_phone">
        <input id="selected_customer_phone" className="jobOrderModal-input jobOrderModal-inputReadOnly"
          value={selectedCustomerObj?.phone || (selectedCustomerId === initialCustomer?.id ? initialCustomer?.phone : "") || ""}
          placeholder="Select customer to view phone" readOnly />
      </Field>}
      </div>

      {/* -------------------------------------------------------------- */}
      {/* Machine Searchable Dropdown                                    */}
      {/* -------------------------------------------------------------- */}
      {!customerOnly && <div className="ita-advanced-row"><Field
        label="Machine Assignment"
        error={errors.machine_id}
        htmlFor="machine_id"
      >
        <input type="hidden" {...register("machine_id")} />

        <div className="searchableSelect-container" ref={machineDropdownRef}>
          <div
            className={`searchableSelect-trigger ${
              errors.machine_id ? "jobOrderModal-inputError" : ""
            }`}
            onClick={() => setIsMachineOpen(!isMachineOpen)}
          >
            {selectedMachineObj ? (
              <div className="searchableSelect-selectedValue">
                <span>
                  {selectedMachineObj.machine_name}{" "}
                  {selectedMachineObj.machine_code &&
                    `(${selectedMachineObj.machine_code.trim()})`}
                </span>
                <FiX
                  className="searchableSelect-clearIcon"
                  onClick={handleClearMachine}
                />
              </div>
            ) : (
              <span className="searchableSelect-placeholder">
                Select or search machine...
              </span>
            )}
            <FiChevronDown className="searchableSelect-arrowIcon" />
          </div>

          {isMachineOpen && (
            <div className="searchableSelect-dropdown">
              <div className="searchableSelect-searchBox">
                <FiSearch className="searchableSelect-searchIcon" />
                <input
                  type="text"
                  className="searchableSelect-input"
                  placeholder="Type to search database..."
                  value={machineSearch}
                  onChange={(e) => setMachineSearch(e.target.value)}
                  autoFocus
                />
              </div>

              <ul className="searchableSelect-list">
                {machineLoading ? (
                  <li className="searchableSelect-stateMessage">
                    Searching machines...
                  </li>
                ) : machineOptions.length > 0 ? (
                  machineOptions.map((machine) => {
                    const isSelected = machine.id === selectedMachineId;
                    return (
                      <li
                        key={machine.id}
                        className={`searchableSelect-option ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() => handleSelectMachine(machine)}
                      >
                        <div className="searchableSelect-optionText">
                          <span className="searchableSelect-name">
                            {machine.machine_name}
                          </span>
                          {machine.machine_code && (
                            <span className="searchableSelect-code">
                              ({machine.machine_code.trim()})
                            </span>
                          )}
                        </div>
                        {isSelected && (
                          <FiCheck className="searchableSelect-checkIcon" />
                        )}
                      </li>
                    );
                  })
                ) : (
                  <li className="searchableSelect-stateMessage">
                    No machines found
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </Field></div>}
    </div>
  );
}
