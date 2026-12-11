import express from "express";
import { randomUUID } from "crypto";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
try {
  const envText = readFileSync(path.join(rootDir, "..", ".env"), "utf8");
  for (const line of envText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && process.env[key] == null) process.env[key] = val;
  }
} catch {
  /* .env yoksa ortam değişkenleri kullanılır */
}

const app = express();
const PORT = Number(process.env.HUB_PORT) || 5181;

app.use(express.json({ limit: "200kb" }));

const HUB_USER = (process.env.HUB_USER || "yesil").trim();
const HUB_PASSWORD = process.env.HUB_PASSWORD || "55";

const sessions = new Map();

const APPS = {
  depo: {
    localApi: process.env.DEPO_API || "http://127.0.0.1:4001",
    liveApi: process.env.DEPO_API_LIVE || "https://depo.yesilimajtekstil.com",
    user: process.env.DEPO_USER || "admin",
    password: process.env.DEPO_PASSWORD || "admin123",
    loginPath: "/api/auth/login",
    loginBody: (u, p) => ({ email: u, password: p }),
    authStyle: "bearer",
  },
  izin: {
    localApi: process.env.IZIN_API || "http://127.0.0.1:3001",
    liveApi: process.env.IZIN_API_LIVE || "https://izin.yesilimajtekstil.com",
    user: process.env.IZIN_USER || "admin",
    password: process.env.IZIN_PASSWORD || "izin5561",
    loginPath: "/api/auth/login",
    loginBody: (u, p) => ({ username: u, password: p }),
    authStyle: "bearer",
  },
  uretim: {
    localApi: process.env.URETIM_API || "http://127.0.0.1:4000",
    liveApi: process.env.URETIM_API_LIVE || "https://takip.yesilimajtekstil.com",
    user: process.env.URETIM_USER || "admin",
    password: process.env.URETIM_PASSWORD || "admin55",
    loginPath: "/api/auth/login",
    loginBody: (u, p) => ({ username: u, password: p }),
    authStyle: "x-auth-token",
  },
};

const tokenCache = new Map();

function todayIso() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const g = (t) => parts.find((p) => p.type === t)?.value;
  return `${g("year")}-${g("month")}-${g("day")}`;
}

function isoFromDate(d) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

function shiftIso(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return isoFromDate(dt);
}

function weekStartIso(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  dt.setDate(dt.getDate() + (day === 0 ? -6 : 1 - day));
  return isoFromDate(dt);
}

function previousWeekdayIso(iso) {
  let cur = iso;
  for (let i = 0; i < 8; i++) {
    cur = shiftIso(cur, -1);
    const [y, m, d] = cur.split("-").map(Number);
    const wd = new Date(y, m - 1, d).getDay();
    if (wd !== 0 && wd !== 6) return cur;
  }
  return shiftIso(iso, -1);
}

function modelIdFromMeta(meta) {
  const mid = meta?.modelId;
  return mid != null && String(mid).trim() !== "" && Number.isFinite(Number(mid)) ? Number(mid) : null;
}

function bottleneckTotal(payload) {
  const stages = Array.isArray(payload?.stages) ? payload.stages : [];
  if (!stages.length) return 0;
  return Math.min(...stages.map((s) => Number(s.total) || 0));
}

function stageQuery(start, end, modelId) {
  const q = `startDate=${start}&endDate=${end}`;
  return modelId != null ? `${q}&modelId=${modelId}` : q;
}

function sumTotals(totals) {
  if (!totals || typeof totals !== "object") return 0;
  return Object.values(totals).reduce((s, n) => s + (Number(n) || 0), 0);
}

function topNamed(obj, n = 6) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return [];
  return Object.entries(obj)
    .map(([name, value]) => ({ name, value: Number(value) || 0 }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, n);
}

function apiBase(appId, mode) {
  const cfg = APPS[appId];
  return (mode === "live" ? cfg.liveApi : cfg.localApi).replace(/\/$/, "");
}

function authHeaders(appId, token) {
  if (APPS[appId].authStyle === "x-auth-token") {
    return { "x-auth-token": token, "Content-Type": "application/json" };
  }
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

async function jsonFetch(url, options = {}) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error || data.message || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function loginApp(appId, mode) {
  const key = `${appId}:${mode}`;
  const cached = tokenCache.get(key);
  if (cached && cached.exp > Date.now()) return cached.token;
  const cfg = APPS[appId];
  const data = await jsonFetch(`${apiBase(appId, mode)}${cfg.loginPath}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cfg.loginBody(cfg.user, cfg.password)),
  });
  const token = data.token;
  if (!token) throw new Error("Token alınamadı");
  tokenCache.set(key, { token, exp: Date.now() + 8 * 60 * 1000 });
  return token;
}

function hubAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const session = sessions.get(token);
  if (!session || session.exp < Date.now()) {
    return res.status(401).json({ message: "Oturum geçersiz. Tekrar giriş yapın." });
  }
  req.hubUser = session.user;
  next();
}

app.post("/api/auth/login", (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (username.toLowerCase() !== HUB_USER.toLowerCase() || password !== HUB_PASSWORD) {
    return res.status(401).json({ message: "Kullanıcı adı veya şifre hatalı" });
  }
  const token = randomUUID();
  sessions.set(token, { user: username, exp: Date.now() + 12 * 60 * 60 * 1000 });
  res.json({ token, user: username, role: "superadmin" });
});

app.get("/api/auth/me", hubAuth, (req, res) => {
  res.json({ user: req.hubUser, role: "superadmin" });
});

app.post("/api/sso/ticket", hubAuth, async (req, res) => {
  const appId = req.body?.app;
  const mode = req.body?.mode === "live" ? "live" : "local";
  if (!APPS[appId]) return res.status(400).json({ message: "Geçersiz uygulama" });
  try {
    const token = await loginApp(appId, mode);
    const data = await jsonFetch(`${apiBase(appId, mode)}/api/auth/sso-ticket`, {
      method: "POST",
      headers: authHeaders(appId, token),
      body: "{}",
    });
    if (!data.ticket) throw new Error("Bilet alınamadı");
    res.json({ ticket: data.ticket });
  } catch (err) {
    res.status(502).json({ message: err instanceof Error ? err.message : "SSO başlatılamadı" });
  }
});

async function depoSummary(mode) {
  const token = await loginApp("depo", mode);
  const [dash, users] = await Promise.all([
    jsonFetch(`${apiBase("depo", mode)}/api/dashboard/summary`, { headers: authHeaders("depo", token) }),
    jsonFetch(`${apiBase("depo", mode)}/api/users`, { headers: authHeaders("depo", token) }).catch(() => []),
  ]);
  const criticalProducts = Array.isArray(dash.criticalProducts)
    ? dash.criticalProducts.slice(0, 8).map((p) => ({
        name: p.name || "—",
        location: p.depotLocation || null,
        minStock: Number(p.minStock) || 0,
        quantity: Number(p.totalQuantity) || 0,
      }))
    : [];
  const recentActivity = Array.isArray(dash.recentActivity)
    ? dash.recentActivity.slice(0, 6).map((m) => ({
        product: m.productName || "—",
        type: m.type || "",
        quantity: Number(m.quantity) || 0,
        user: m.userName || "",
        at: m.createdAt || null,
        warehouse: m.warehouseCode || "",
      }))
    : [];
  const warehouses = Array.isArray(dash.warehousePreview)
    ? dash.warehousePreview.slice(0, 5).map((w) => ({
        name: w.name || "—",
        quantity: Number(w.quantity) || 0,
        value: Number(w.value) || 0,
      }))
    : [];
  return {
    online: true,
    productCount: dash.productCount ?? 0,
    warehouseCount: dash.warehouseCount ?? 0,
    totalUnits: dash.totalUnits ?? 0,
    totalStockValue: dash.totalStockValue ?? 0,
    criticalStockCount: dash.criticalStockCount ?? criticalProducts.length,
    todayIn: dash.todayMovements?.in ?? 0,
    todayOut: dash.todayMovements?.out ?? 0,
    todayQtyIn: dash.todayQuantity?.in ?? 0,
    todayQtyOut: dash.todayQuantity?.out ?? 0,
    userCount: Array.isArray(users) ? users.length : 0,
    criticalProducts,
    recentActivity,
    warehouses,
  };
}

async function izinSummary(mode) {
  const token = await loginApp("izin", mode);
  const headers = authHeaders("izin", token);
  const base = apiBase("izin", mode);
  const [stats, accounts, pendingRaw] = await Promise.all([
    jsonFetch(`${base}/api/stats`, { headers }),
    jsonFetch(`${base}/api/users/accounts`, { headers }).catch(() => []),
    jsonFetch(`${base}/api/leaves?status=beklemede`, { headers }).catch(() => []),
  ]);
  const att = stats.latestAttendance || {};
  const roster = stats.rosterToday || {};
  const pendingLeavesList = (Array.isArray(pendingRaw) ? pendingRaw : []).slice(0, 8).map((l) => ({
    name: l.fullName || l.username || "—",
    reason: l.reason || "",
    startDate: l.startDate || null,
    endDate: l.endDate || null,
  }));
  return {
    online: true,
    totalLeaves: stats.totalLeaves ?? 0,
    pendingLeaves: stats.pendingLeaves ?? 0,
    approvedLeaves: stats.approvedLeaves ?? 0,
    rejectedLeaves: stats.rejectedLeaves ?? 0,
    attendancePresent: att.working ?? att.present ?? att.gelen ?? null,
    attendanceAbsent: att.absent ?? null,
    attendanceLeave: att.leave ?? null,
    attendanceTotal: att.totalPersonnel ?? roster.totalPersonnel ?? null,
    attendanceDate: att.attendanceDate ?? att.date ?? roster.date ?? null,
    onLeaveToday: roster.onLeaveToday ?? null,
    availableToday: roster.availableToday ?? null,
    rosterTotal: roster.totalPersonnel ?? null,
    userCount: Array.isArray(accounts) ? accounts.length : 0,
    pendingList: pendingLeavesList,
  };
}

const PROD_SLOTS = [
  "t1000", "t1300", "t1600", "t1830",
  "h0900", "h1000", "h1115", "h1215", "h1300", "h1445", "h1545", "h1700", "h1830",
];
const HOUR_SLOTS = ["h0900", "h1000", "h1115", "h1215", "h1300", "h1445", "h1545", "h1700", "h1830"];

function slotSum(row) {
  return PROD_SLOTS.reduce((s, k) => s + (Number(row?.[k]) || 0), 0);
}

function lastFilledHourIndex(row) {
  let last = -1;
  for (let i = 0; i < HOUR_SLOTS.length; i++) {
    if ((Number(row?.[HOUR_SLOTS[i]]) || 0) > 0) last = i;
  }
  return last;
}

function dkMapFromRows(dkRows) {
  const dkMap = {};
  for (const r of dkRows || []) {
    dkMap[`${r.teamCode}|${String(r.processName || "").trim()}`] =
      Number(String(r.dkAdet ?? "").replace(",", ".")) || 0;
  }
  return dkMap;
}

/** Üretim ana sayfa çipi ile aynı: hedefi olan, sahada ve adet girmiş personelin ortalaması. */
function chipEfficiency(rows, dkRows, intraday) {
  const dkMap = dkMapFromRows(dkRows);
  let sum = 0;
  let n = 0;
  for (const row of rows || []) {
    if (row.absentForDay) continue;
    const total = slotSum(row);
    if (total <= 0) continue;
    const dk = dkMap[`${row.team}|${String(row.process || "").trim()}`] || 0;
    const saatlik = dk * 60;
    const gunluk = dk * 60 * 9;
    if (gunluk <= 0) continue;
    let pct;
    if (intraday) {
      if (saatlik <= 0) continue;
      const lastIdx = lastFilledHourIndex(row);
      const hours = lastIdx >= 0 ? lastIdx + 1 : 9;
      const perHour = Math.round(total / Math.max(hours, 1));
      pct = Math.min(Math.round((perHour / saatlik) * 100), 100);
    } else {
      pct = Math.min(Math.round((total / gunluk) * 100), 100);
    }
    sum += pct;
    n++;
  }
  return { avg: n > 0 ? Math.round(sum / n) : null, count: n };
}

async function uretimSummary(mode) {
  const token = await loginApp("uretim", mode);
  const date = todayIso();
  const yesterday = previousWeekdayIso(date);
  const weekStart = weekStartIso(date);
  const headers = authHeaders("uretim", token);
  const base = apiBase("uretim", mode);
  const [meta, yMeta, prodRows, yProdRows, workers, users, utuAn, utuSum, top, dkRows] = await Promise.all([
    jsonFetch(`${base}/api/production/day-meta?date=${date}`, { headers }).catch(() => null),
    jsonFetch(`${base}/api/production/day-meta?date=${yesterday}`, { headers }).catch(() => null),
    jsonFetch(`${base}/api/production?date=${date}`, { headers }).catch(() => []),
    jsonFetch(`${base}/api/production?date=${yesterday}`, { headers }).catch(() => []),
    jsonFetch(`${base}/api/workers`, { headers }).catch(() => []),
    jsonFetch(`${base}/api/users`, { headers }).catch(() => []),
    jsonFetch(`${base}/api/utu-paket/analytics?startDate=${date}&endDate=${date}`, { headers }).catch(() => null),
    jsonFetch(`${base}/api/utu-paket/ekran1-summary?date=${date}`, { headers }).catch(() => null),
    jsonFetch(`${base}/api/analytics/top-workers?startDate=${date}&endDate=${date}&limit=80&hour=`, { headers }).catch(() => []),
    jsonFetch(`${base}/api/proses-veri/${encodeURIComponent("__genel_verimlilik__")}`, { headers }).catch(() => []),
  ]);
  const modelId = modelIdFromMeta(meta);
  const yModelId = modelIdFromMeta(yMeta);
  const [stageToday, stageYesterday, stageWeek] = await Promise.all([
    jsonFetch(`${base}/api/production/hedef-stage-totals?${stageQuery(date, date, modelId)}`, { headers }).catch(() => null),
    jsonFetch(`${base}/api/production/hedef-stage-totals?${stageQuery(yesterday, yesterday, yModelId)}`, { headers }).catch(() => null),
    jsonFetch(`${base}/api/production/hedef-stage-totals?${stageQuery(weekStart, date, modelId)}`, { headers }).catch(() => null),
  ]);
  const todayTotal = bottleneckTotal(stageToday);
  const liveEff = chipEfficiency(prodRows, dkRows, true);
  const prevEff = chipEfficiency(yProdRows, dkRows, false);
  const topWorkers = (Array.isArray(top) ? top : [])
    .filter((w) => (Number(w.totalProduction) || 0) > 0)
    .slice(0, 5)
    .map((w) => ({
      name: w.name || "—",
      team: w.team || "",
      process: w.process || "",
      total: Number(w.totalProduction) || 0,
    }));
  const pt = utuAn?.periodTotals || {};
  const stages = (Array.isArray(stageToday?.stages) ? stageToday.stages : [])
    .map((s) => ({ name: s.teamLabel || s.processName || "—", value: Number(s.total) || 0 }))
    .filter((x) => x.value > 0)
    .slice(0, 6);
  return {
    online: true,
    todayTotal,
    yesterdayTotal: bottleneckTotal(stageYesterday),
    weekTotal: bottleneckTotal(stageWeek),
    workerCount: Array.isArray(workers) ? workers.length : 0,
    activeToday: liveEff.count || topWorkers.length,
    userCount: Array.isArray(users) ? users.length : 0,
    avgEfficiency: liveEff.avg,
    avgEfficiencyCount: liveEff.count,
    prevAvgEfficiency: prevEff.avg,
    stages,
    topWorkers,
    utuPaketOptik: Number(pt.optik) || 0,
    utuPaketUtu: Number(pt.utu) || 0,
    utuPaketPaketleme: Number(pt.paketleme) || 0,
    utuPaketToday: Number(utuSum?.todayProduced) || 0,
    utuPaketTarget: Number(utuSum?.target) || 0,
  };
}

app.get("/api/summary", hubAuth, async (req, res) => {
  const mode = req.query.mode === "live" ? "live" : "local";
  const wrap = async (fn) => {
    try {
      return await fn(mode);
    } catch (err) {
      return { online: false, error: err instanceof Error ? err.message : "Bağlantı yok" };
    }
  };
  const [depo, izin, uretim] = await Promise.all([wrap(depoSummary), wrap(izinSummary), wrap(uretimSummary)]);
  res.json({ mode, depo, izin, uretim });
});

app.get("/api/management", hubAuth, async (req, res) => {
  const mode = req.query.mode === "live" ? "live" : "local";
  const wrap = async (fn) => {
    try {
      return await fn(mode);
    } catch (err) {
      return { online: false, error: err instanceof Error ? err.message : "Bağlantı yok", users: [] };
    }
  };

  const loadUsers = async (appId, path) => {
    const token = await loginApp(appId, mode);
    const users = await jsonFetch(`${apiBase(appId, mode)}${path}`, { headers: authHeaders(appId, token) });
    return Array.isArray(users) ? users : [];
  };

  const [summary, depoUsers, izinUsers, uretimUsers] = await Promise.all([
    wrap(async (m) => {
      const [d, i, u] = await Promise.all([depoSummary(m), izinSummary(m), uretimSummary(m)]);
      return { online: true, depo: d, izin: i, uretim: u };
    }),
    wrap(async (m) => ({ online: true, users: await loadUsers("depo", "/api/users") })),
    wrap(async (m) => ({ online: true, users: await loadUsers("izin", "/api/users/accounts") })),
    wrap(async (m) => ({ online: true, users: await loadUsers("uretim", "/api/users") })),
  ]);

  res.json({
    role: "superadmin",
    mode,
    summary: summary.online ? summary : { depo: summary, izin: summary, uretim: summary },
    users: {
      depo: depoUsers.users || [],
      izin: izinUsers.users || [],
      uretim: uretimUsers.users || [],
    },
    status: {
      depo: depoUsers.online ? "online" : "offline",
      izin: izinUsers.online ? "online" : "offline",
      uretim: uretimUsers.online ? "online" : "offline",
    },
    errors: {
      depo: depoUsers.error || null,
      izin: izinUsers.error || null,
      uretim: uretimUsers.error || null,
    },
  });
});

app.listen(PORT, process.env.HUB_HOST || "127.0.0.1", () => {
  console.log(`Hub API http://${process.env.HUB_HOST || "127.0.0.1"}:${PORT}`);
});
