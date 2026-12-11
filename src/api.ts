import type { AppId } from "./apps";

const TOKEN_KEY = "tekgiris-token";

export function getHubToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setHubToken(token: string | null) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export async function hubApi<T>(path: string, options: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) };
  const token = getHubToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body = options.body;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }
  const res = await fetch(`/api${path}`, { ...options, headers, body });
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (res.status === 401) {
    setHubToken(null);
    throw new Error(data.message || "Oturum sona erdi");
  }
  if (!res.ok) throw new Error(data.message || "İstek başarısız");
  return data as T;
}

export type NamedValue = { name: string; value: number };

export type TopWorker = { name: string; team?: string; process?: string; total: number };

export type PendingLeave = { name: string; reason?: string; startDate?: string | null; endDate?: string | null };

export type CriticalProduct = { name: string; location?: string | null; minStock: number; quantity: number };

export type StockMove = {
  product: string;
  type: string;
  quantity: number;
  user?: string;
  at?: string | null;
  warehouse?: string;
};

export type WarehouseSlice = { name: string; quantity: number; value?: number };

export type AppSummary = {
  online: boolean;
  error?: string;
  productCount?: number;
  warehouseCount?: number;
  totalUnits?: number;
  totalStockValue?: number;
  criticalStockCount?: number;
  todayIn?: number;
  todayOut?: number;
  todayQtyIn?: number;
  todayQtyOut?: number;
  userCount?: number;
  totalLeaves?: number;
  pendingLeaves?: number;
  approvedLeaves?: number;
  rejectedLeaves?: number;
  attendancePresent?: number | null;
  attendanceAbsent?: number | null;
  attendanceLeave?: number | null;
  attendanceTotal?: number | null;
  attendanceDate?: string | null;
  onLeaveToday?: number | null;
  availableToday?: number | null;
  rosterTotal?: number | null;
  pendingList?: PendingLeave[];
  criticalProducts?: CriticalProduct[];
  recentActivity?: StockMove[];
  warehouses?: WarehouseSlice[];
  todayTotal?: number;
  yesterdayTotal?: number;
  weekTotal?: number;
  workerCount?: number;
  activeToday?: number;
  avgEfficiency?: number | null;
  avgEfficiencyCount?: number;
  prevAvgEfficiency?: number | null;
  stages?: NamedValue[];
  topWorkers?: TopWorker[];
  utuPaketOptik?: number;
  utuPaketUtu?: number;
  utuPaketPaketleme?: number;
  utuPaketToday?: number;
  utuPaketTarget?: number;
};

export type HubSummary = {
  mode: string;
} & Record<AppId, AppSummary>;
