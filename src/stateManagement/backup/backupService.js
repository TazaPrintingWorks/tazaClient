import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { buildQuery } from "@/utils/queryBuilder";

export async function fetchBackupHistory(params = {}) {
  const query = buildQuery(params);
  const response = await axiosInstance.get(`${ENDPOINTS.BACKUP.HISTORY}?${query}`);
  return response.data;
}

export async function requestBackupOtp({ password, action } = {}) {
  const response = await axiosInstance.post(ENDPOINTS.BACKUP.REQUEST_OTP, { password, action });
  return response.data;
}

export async function createBackup({ mode, password, otp, start_date, end_date }) {
  const response = await axiosInstance.post(ENDPOINTS.BACKUP.CREATE, {
    mode,
    password,
    otp,
    start_date,
    end_date,
  });
  return response.data;
}

export async function restoreBackup(id, { password, otp, zipPassword }) {
  const response = await axiosInstance.post(ENDPOINTS.BACKUP.RESTORE(id), {
    password,
    otp,
    zip_password: zipPassword,
  });
  return response.data;
}

export async function downloadBackup(id, filename) {
  const response = await axiosInstance.get(ENDPOINTS.BACKUP.DOWNLOAD(id), {
    responseType: "blob",
  });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || `backup-${id}.zip`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function getBackupCapabilities() {
  const response = await axiosInstance.get("/backup/capabilities");
  return response.data;
}

// A full reset is deliberately two-step. A verified, downloaded backup is mandatory.
export async function prepareFullReset({password,otp}) {
  const {data}=await axiosInstance.post('/backup/clear-all/prepare',{password,otp});
  return data;
}
export async function executeFullReset({password,otp,backupId,confirmation}) {
  const {data}=await axiosInstance.post('/backup/clear-all/execute',{
    password,otp,backup_id:backupId,confirmation,
  });
  return data;
}

export async function previewSelectiveClear({ start_date, end_date, entities }) {
  const { data } = await axiosInstance.post("/backup/selective-clear/preview", {
    start_date,
    end_date,
    entities,
  });
  return data;
}

export async function executeSelectiveClear({
  password,
  otp,
  start_date,
  end_date,
  entities,
  create_backup,
  confirmation,
}) {
  const { data } = await axiosInstance.post("/backup/selective-clear/execute", {
    password,
    otp,
    start_date,
    end_date,
    entities,
    create_backup,
    confirmation,
  });
  return data;
}
