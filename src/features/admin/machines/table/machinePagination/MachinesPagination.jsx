import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import {
  setPage,
  setItemPerPage,
  fetchMachinesAsync,
  selectMetaData,
} from "../../../../../stateManagement/slices/machine/machinesSlice";
import "./MachinesPagination.css";

const PAGE_SIZES = [1, 5, 10, 20, 50];

const MachinesPagination = () => {
  const dispatch = useDispatch();
  const { total, status, page, itemPerPage, search } =
    useSelector(selectMetaData);

  const totalPages = Math.ceil(total / itemPerPage);
  const start = total === 0 ? 0 : (page - 1) * itemPerPage + 1;
  const end = Math.min(page * itemPerPage, total);

  useEffect(() => {
    dispatch(
      fetchMachinesAsync({
        page,
        itemPerPage: itemPerPage,
        search: search || null,
        status,
      }),
    );
  }, [dispatch, page, itemPerPage, search, status]);

  return (
    <div className="mp-bar">
      <span className="mp-info">
        Showing {start} to {end} of {total} entries
      </span>
      <div className="mp-controls">
        <button
          className="mp-btn"
          disabled={page <= 1}
          onClick={() => dispatch(setPage(page - 1))}
        >
          <IconChevronLeft size={15} />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            className={`mp-btn ${p === page ? "active" : ""}`}
            onClick={() => dispatch(setPage(p))}
          >
            {p}
          </button>
        ))}
        <button
          className="mp-btn"
          disabled={page >= totalPages}
          onClick={() => dispatch(setPage(page + 1))}
        >
          <IconChevronRight size={15} />
        </button>
      </div>
      <select
        className="mp-size-select"
        value={itemPerPage}
        onChange={(e) => dispatch(setItemPerPage(Number(e.target.value)))}
      >
        {PAGE_SIZES.map((s) => (
          <option key={s} value={s}>
            {s} / page
          </option>
        ))}
      </select>
    </div>
  );
};

export default MachinesPagination;
