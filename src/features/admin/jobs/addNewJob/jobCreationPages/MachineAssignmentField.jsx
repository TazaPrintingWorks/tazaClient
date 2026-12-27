import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import axiosInstance from "@/api/axiosInstance";
import { selectMachinesData } from "@/stateManagement/slices/machine/machinesSlice";
import Field from "../components/Field";

let cachedMachines = null;
let inFlightMachines = null;

export default function MachineAssignmentField({ watch, setValue, initialMachine, error }) {
  const reduxMachines = useSelector(selectMachinesData) || [];
  const [fetchedMachines, setFetchedMachines] = useState(cachedMachines || []);
  const machineId = watch("machine_id") || "";

  useEffect(() => {
    if (reduxMachines.length > 0 || cachedMachines?.length > 0) return;
    let active = true;
    if (!inFlightMachines) {
      inFlightMachines = axiosInstance
        .get("/machines/", { params: { page: 1, itemPerPage: 500 } })
        .then((r) => {
          const list = r.data?.list || r.data?.items || [];
          cachedMachines = list;
          return list;
        })
        .catch(() => [])
        .finally(() => {
          inFlightMachines = null;
        });
    }
    inFlightMachines.then((list) => {
      if (active) setFetchedMachines(list);
    });
    return () => {
      active = false;
    };
  }, [reduxMachines.length]);

  const machines = useMemo(() => {
    const map = new Map();
    [...reduxMachines, ...fetchedMachines, ...(initialMachine ? [initialMachine] : [])]
      .filter((m) => m?.id && !m.soft_deleted)
      .forEach((m) => map.set(String(m.id), m));
    return [...map.values()];
  }, [reduxMachines, fetchedMachines, initialMachine]);

  return (
    <Field label="Machine (preset or manual)" error={error} htmlFor="quick_machine_id">
      <select
        id="quick_machine_id"
        className={`jobOrderModal-select ${error ? "jobOrderModal-inputError" : ""}`}
        value={machineId}
        onChange={(e) =>
          setValue("machine_id", e.target.value, {
            shouldValidate: true,
            shouldDirty: true,
          })
        }
      >
        <option value="">No machine selected</option>
        {machines.map((m) => (
          <option key={m.id} value={m.id}>
            {m.machine_name}
            {m.machine_code ? ` (${m.machine_code})` : ""}
          </option>
        ))}
        {machineId && !machines.some((m) => String(m.id) === String(machineId)) && (
          <option value={machineId}>Assigned machine (unavailable)</option>
        )}
      </select>
    </Field>
  );
}
