import axiosInstance from "../api/axiosInstance";
import ENDPOINTS from "../constants/endpoints";
import jobSeedData from "../features/admin/jobs/data/jobSeedData";
import { calculateJobFinance, mapApiJobToUi } from "../utils/jobUtils";

const STORAGE_KEY = "idmp27_job_orders";

// IDMP-27 job service.
// It calls backend endpoints when they are available. Because the current shared backend branch may not yet expose /jobs,
// every read/write has a localStorage fallback so the frontend can be reviewed without blocking on backend merge timing.
const readLocalJobs = () => {
  const storedJobs = localStorage.getItem(STORAGE_KEY);

  if (!storedJobs) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(jobSeedData));
    return jobSeedData;
  }

  try {
    return JSON.parse(storedJobs);
  } catch {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(jobSeedData));
    return jobSeedData;
  }
};

const writeLocalJobs = (jobs) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
};

const buildJobNumber = (jobs) => {
  const nextNumber = jobs.length + 123;
  return `JOB-${nextNumber}`;
};

const prepareJobPayload = (payload) => {
  const finance = calculateJobFinance(payload);
  const jobNumber = payload.job_number || payload.id;

  return {
    ...payload,
    ...finance,
    id: jobNumber,
    job_number: jobNumber,
    customer_name: payload.customer_name || payload.customer || "",
    machine_name: payload.machine_name || payload.machine || "",
  };
};

const jobService = {
  async getJobs(params = {}) {
    try {
      const response = await axiosInstance.get(ENDPOINTS.JOBS.LIST, { params });
      const rawJobs =
        response.data?.items || response.data?.data || response.data || [];
      return Array.isArray(rawJobs) ? rawJobs.map(mapApiJobToUi) : [];
    } catch {
      console.info(
        "Job API unavailable. Using local job data for IDMP-27 review.",
      );
      return readLocalJobs().map(mapApiJobToUi);
    }
  },

  async getJobById(id) {
    try {
      const response = await axiosInstance.get(ENDPOINTS.JOBS.GET_BY_ID(id));
      return mapApiJobToUi(response.data);
    } catch {
      const job = readLocalJobs().find(
        (item) => item.id === id || item.job_number === id,
      );
      return job ? mapApiJobToUi(job) : null;
    }
  },

  async createJob(payload) {
    try {
      const response = await axiosInstance.post(ENDPOINTS.JOBS.CREATE, payload);
      return mapApiJobToUi(response.data);
    } catch {
      const jobs = readLocalJobs();
      const job_number = buildJobNumber(jobs);
      const newJob = prepareJobPayload({
        ...payload,
        job_number,
        id: job_number,
      });
      const updatedJobs = [newJob, ...jobs];
      writeLocalJobs(updatedJobs);
      return mapApiJobToUi(newJob);
    }
  },

  async updateJob(id, payload) {
    try {
      const response = await axiosInstance.put(
        ENDPOINTS.JOBS.UPDATE(id),
        payload,
      );
      return mapApiJobToUi(response.data);
    } catch {
      const jobs = readLocalJobs();
      const updatedJob = prepareJobPayload({ ...payload, id, job_number: id });
      const updatedJobs = jobs.map((job) =>
        job.id === id || job.job_number === id
          ? { ...job, ...updatedJob }
          : job,
      );
      writeLocalJobs(updatedJobs);
      return mapApiJobToUi(updatedJob);
    }
  },

  async updateJobStatus(id, status, note = "") {
    try {
      const response = await axiosInstance.patch(
        ENDPOINTS.JOBS.UPDATE_STATUS(id),
        {
          job_status: status,
          note,
        },
      );
      return mapApiJobToUi(response.data);
    } catch {
      const jobs = readLocalJobs();
      const updatedJobs = jobs.map((job) =>
        job.id === id || job.job_number === id
          ? { ...job, job_status: status, status_note: note }
          : job,
      );
      writeLocalJobs(updatedJobs);
      return mapApiJobToUi(
        updatedJobs.find((job) => job.id === id || job.job_number === id),
      );
    }
  },

  async archiveJob(id) {
    try {
      await axiosInstance.delete(ENDPOINTS.JOBS.DELETE(id));
      return id;
    } catch {
      const jobs = readLocalJobs().map((job) =>
        job.id === id || job.job_number === id
          ? { ...job, job_status: "CANCELLED", is_deleted: true }
          : job,
      );
      writeLocalJobs(jobs);
      return id;
    }
  },
};

export default jobService;
