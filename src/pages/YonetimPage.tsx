import { useEffect, useMemo, useState } from "react";
import { hubApi } from "../api";
import type { HubSettings } from "../settings";

type Mgmt = {
  status: { depo: string; izin: string; uretim: string };
  errors: { depo: string | null; izin: string | null; uretim: string | null };
  users: {
    depo: { name?: string; email?: string; role?: string }[];
    izin: { fullName?: string; username?: string; role?: string }[];
    uretim: { username?: string; role?: string }[];
  };
  summary: {
    depo?: {
      online?: boolean;
      productCount?: number;
      criticalStockCount?: number;
      userCount?: number;
      totalStockValue?: number;
    };
    izin?: {
      online?: boolean;
      pendingLeaves?: number;
      totalLeaves?: number;
      userCount?: number;
      attendancePresent?: number | null;
    };
    uretim?: {
      online?: boolean;
      todayTotal?: number;
      workerCount?: number;
      userCount?: number;
      avgEfficiency?: number | null;
      avgEfficiencyCount?: number;
    };
  };
};

type Props = { settings: HubSettings };

function roleLabel(role?: string) {
  const r = String(role || "").toLowerCase();
  if (r === "admin" || r === "superadmin") return "Yönetici";
  if (r === "veri_girisi") return "Veri girişi";
  if (r === "personel") return "Personel";
  if (r === "user") return "Kullanıcı";
  return role || "—";
}

function money(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(n);
}

export default function YonetimPage({ settings }: Props) {
  const [data, setData] = useState<Mgmt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    const mode = settings.mode === "live" ? "live" : "local";
    hubApi<Mgmt>(`/management?mode=${mode}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Yönetim verisi alınamadı"));
  }, [settings.mode]);

  const onlineCount = data ? [data.status.uretim, data.status.izin, data.status.depo].filter((s) => s === "online").length : 0;
  const totalUsers =
    (data?.users.uretim?.length || 0) + (data?.users.izin?.length || 0) + (data?.users.depo?.length || 0);
  const needle = q.trim().toLocaleLowerCase("tr");

  const match = (parts: string[]) => !needle || parts.join(" ").toLocaleLowerCase("tr").includes(needle);

  const uretimUsers = useMemo(
    () => (data?.users.uretim || []).filter((u) => match([u.username || "", u.role || ""])),
    [data, needle],
  );
  const izinUsers = useMemo(
    () => (data?.users.izin || []).filter((u) => match([u.fullName || "", u.username || "", u.role || ""])),
    [data, needle],
  );
  const depoUsers = useMemo(
    () => (data?.users.depo || []).filter((u) => match([u.name || "", u.email || "", u.role || ""])),
    [data, needle],
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-3 pb-6 sm:gap-5 sm:p-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">Süper admin</p>
        <h1 className="mt-1 text-[1.35rem] font-bold tracking-tight text-slate-900 sm:text-2xl">Yönetim sistemi</h1>
        <p className="mt-1.5 text-sm leading-6 text-slate-600">
          Kullanıcılar, roller ve bağlantı durumu. Programa giriş süper admin oturumu ile yapılır.
        </p>
      </div>

      {error ? <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Mini label="Bağlı sistem" value={`${onlineCount}/3`} />
        <Mini label="Panel kullanıcı" value={String(totalUsers)} />
        <Mini label="Bekleyen izin" value={data?.summary?.izin?.pendingLeaves != null ? String(data.summary.izin.pendingLeaves) : "—"} />
        <Mini label="Kritik stok" value={data?.summary?.depo?.criticalStockCount != null ? String(data.summary.depo.criticalStockCount) : "—"} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <StatusCard
          title="Üretim"
          status={data?.status.uretim}
          error={data?.errors.uretim}
          lines={[
            `Kullanıcı ${data?.users.uretim?.length ?? "—"}`,
            data?.summary?.uretim?.todayTotal != null ? `Bugün ${money(data.summary.uretim.todayTotal)}` : null,
            data?.summary?.uretim?.avgEfficiency != null
              ? `Verim %${data.summary.uretim.avgEfficiency}${data.summary.uretim.avgEfficiencyCount ? ` (${data.summary.uretim.avgEfficiencyCount} kişi)` : ""}`
              : null,
            data?.summary?.uretim?.workerCount != null ? `Çalışan ${data.summary.uretim.workerCount}` : null,
          ]}
        />
        <StatusCard
          title="İzin"
          status={data?.status.izin}
          error={data?.errors.izin}
          lines={[
            `Kullanıcı ${data?.users.izin?.length ?? "—"}`,
            data?.summary?.izin?.pendingLeaves != null ? `Bekleyen ${data.summary.izin.pendingLeaves}` : null,
            data?.summary?.izin?.totalLeaves != null ? `Toplam izin ${data.summary.izin.totalLeaves}` : null,
            data?.summary?.izin?.attendancePresent != null ? `Sahada ${data.summary.izin.attendancePresent}` : null,
          ]}
        />
        <StatusCard
          title="Depo"
          status={data?.status.depo}
          error={data?.errors.depo}
          lines={[
            `Kullanıcı ${data?.users.depo?.length ?? "—"}`,
            data?.summary?.depo?.productCount != null ? `Ürün ${data.summary.depo.productCount}` : null,
            data?.summary?.depo?.criticalStockCount != null ? `Kritik ${data.summary.depo.criticalStockCount}` : null,
          ]}
        />
      </div>

      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Kullanıcı ara…"
        className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:text-sm"
      />

      <UserBlock
        title="Üretim kullanıcıları"
        rows={uretimUsers.map((u) => ({ name: u.username || "—", role: roleLabel(u.role) }))}
      />
      <UserBlock
        title="İzin panel kullanıcıları"
        rows={izinUsers.map((u) => ({ name: u.fullName || u.username || "—", role: roleLabel(u.role) }))}
      />
      <UserBlock
        title="Depo kullanıcıları"
        rows={depoUsers.map((u) => ({ name: u.name || u.email || "—", role: roleLabel(u.role), extra: u.email && u.name ? u.email : undefined }))}
      />
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
      <p className="text-lg font-bold tabular-nums text-slate-900">{value}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </div>
  );
}

function StatusCard({
  title,
  status,
  error,
  lines,
}: {
  title: string;
  status?: string;
  error?: string | null;
  lines: (string | null | undefined)[];
}) {
  const online = status === "online";
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <span className={`text-xs font-semibold ${online ? "text-emerald-600" : "text-slate-400"}`}>
          {status ? (online ? "Çevrimiçi" : "Çevrimdışı") : "…"}
        </span>
      </div>
      <ul className="mt-3 space-y-1 text-sm text-slate-600">
        {lines.filter(Boolean).map((line) => (
          <li key={line as string}>{line}</li>
        ))}
      </ul>
      {error ? <p className="mt-2 text-xs text-rose-600">{error}</p> : null}
    </div>
  );
}

function UserBlock({ title, rows }: { title: string; rows: { name: string; role: string; extra?: string }[] }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <span className="text-xs text-slate-400">{rows.length}</span>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">Kayıt yok veya sistem kapalı</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm text-slate-700">
          {rows.map((row) => (
            <li key={`${row.name}-${row.role}-${row.extra || ""}`} className="flex min-h-11 items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate font-medium">{row.name}</span>
                {row.extra ? <span className="block truncate text-xs text-slate-400">{row.extra}</span> : null}
              </span>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {row.role}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
