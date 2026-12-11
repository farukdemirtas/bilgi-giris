import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  ExternalLink,
  Factory,
  Package,
  RefreshCw,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { APPS, type AppId } from "../apps";
import { hubApi, type AppSummary, type HubSummary } from "../api";
import { getAppUrl, type HubSettings } from "../settings";

type Props = {
  settings: HubSettings;
  onOpen: (id: AppId) => void;
};

function money(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(n);
}

function compactMoney(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(".", ",")} Mn ₺`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1).replace(".", ",")} B ₺`;
  return `${money(n)} ₺`;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}

function todayLabel() {
  return new Intl.DateTimeFormat("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

function formatDay(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" }).format(d);
}

function dash(n?: number | null, format?: (n: number) => string) {
  if (n == null) return "—";
  return format ? format(n) : money(n);
}

export default function OverviewPage({ settings, onOpen }: Props) {
  const [summary, setSummary] = useState<HubSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async (silent = false) => {
    const mode = settings.mode === "live" ? "live" : "local";
    if (!silent) setLoading(true);
    setError(null);
    try {
      const data = await hubApi<HubSummary>(`/summary?mode=${mode}`);
      setSummary(data);
      setUpdatedAt(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Özet alınamadı");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [settings.mode]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = window.setInterval(() => void load(true), 45000);
    return () => window.clearInterval(id);
  }, [load]);

  const onlineCount = useMemo(() => {
    if (!summary) return 0;
    return APPS.filter((app) => summary[app.id]?.online).length;
  }, [summary]);

  const depo = summary?.depo;
  const izin = summary?.izin;
  const uretim = summary?.uretim;
  const attention: { text: string; onOpen: AppId }[] = [];
  if (izin?.online && (izin.pendingLeaves ?? 0) > 0) {
    attention.push({ text: `${izin.pendingLeaves} izin onayı bekliyor`, onOpen: "izin" });
  }
  if (depo?.online && (depo.criticalStockCount ?? 0) > 0) {
    attention.push({ text: `${depo.criticalStockCount} ürün kritik stokta`, onOpen: "depo" });
  }
  if (uretim?.online && uretim.avgEfficiency != null && uretim.avgEfficiency < 75) {
    attention.push({ text: `Üretim verimliliği %${uretim.avgEfficiency}`, onOpen: "uretim" });
  }
  if (izin?.online && (izin.attendanceAbsent ?? 0) > 0) {
    attention.push({ text: `${izin.attendanceAbsent} kişi yoklamada eksik`, onOpen: "izin" });
  }
  if (
    uretim?.online &&
    (uretim.utuPaketTarget ?? 0) > 0 &&
    (uretim.utuPaketToday ?? 0) < uretim.utuPaketTarget! * 0.7
  ) {
    attention.push({
      text: `Ütü-paket hedefinin gerisinde (${dash(uretim.utuPaketToday)} / ${dash(uretim.utuPaketTarget)})`,
      onOpen: "uretim",
    });
  }

  const kpis: {
    label: string;
    value: string;
    hint: string;
    icon: LucideIcon;
    warn?: boolean;
  }[] = [
    {
      label: "Bugün üretim",
      value: uretim?.online ? money(uretim.todayTotal ?? 0) : "—",
      hint: uretim?.online && uretim.yesterdayTotal != null ? `Dün ${money(uretim.yesterdayTotal)}` : "Tamamlanan",
      icon: Package,
    },
    {
      label: "Verimlilik",
      value: uretim?.online && uretim.avgEfficiency != null ? `%${uretim.avgEfficiency}` : "—",
      hint:
        uretim?.avgEfficiencyCount
          ? `${uretim.avgEfficiencyCount} kişi${uretim.prevAvgEfficiency != null ? ` · önceki %${uretim.prevAvgEfficiency}` : ""}`
          : "Üretim",
      icon: Factory,
      warn: uretim?.avgEfficiency != null && uretim.avgEfficiency < 75,
    },
    {
      label: "Bekleyen izin",
      value: izin?.online ? String(izin.pendingLeaves ?? 0) : "—",
      hint: "İzin",
      icon: CalendarDays,
      warn: (izin?.pendingLeaves ?? 0) > 0,
    },
    {
      label: "Sahada",
      value: izin?.online && izin.attendancePresent != null ? money(izin.attendancePresent) : "—",
      hint: formatDay(izin?.attendanceDate) || "Yoklama",
      icon: Users,
    },
    {
      label: "Kritik stok",
      value: depo?.online ? String(depo.criticalStockCount ?? 0) : "—",
      hint: "Depo",
      icon: AlertTriangle,
      warn: (depo?.criticalStockCount ?? 0) > 0,
    },
    {
      label: "Stok değeri",
      value: depo?.online ? compactMoney(depo.totalStockValue ?? 0) : "—",
      hint: "Depo",
      icon: Warehouse,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-3 pb-6 sm:gap-6 sm:p-6 lg:p-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">Süper yönetici</p>
          <h1 className="mt-0.5 text-[1.35rem] font-bold tracking-tight text-slate-900 sm:text-3xl">
            {greeting()}
          </h1>
          <p className="mt-1 capitalize text-sm text-slate-500">{todayLabel()}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">Yenile</span>
        </button>
      </div>

      {error ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">{error}</p>
      ) : null}

      <section className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600 p-4 text-white shadow-lg shadow-emerald-900/15 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 right-16 h-36 w-36 rounded-full bg-teal-300/20" />
        <div className="relative">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider">
              Günlük özet
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium">
              {onlineCount}/3 sistem bağlı
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium">
              {settings.mode === "live" ? "Canlı sunucu" : "Bu bilgisayar"}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <HeroStat label="Bugün üretim" short="Üretim" value={uretim?.online ? money(uretim.todayTotal ?? 0) : "—"} />
            <HeroStat label="Bekleyen izin" short="İzin" value={izin?.online ? String(izin.pendingLeaves ?? 0) : "—"} />
            <HeroStat label="Kritik stok" short="Kritik" value={depo?.online ? String(depo.criticalStockCount ?? 0) : "—"} />
          </div>
          {updatedAt ? (
            <p className="mt-4 text-[11px] text-white/70">
              Son güncelleme {updatedAt.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
              <span className="text-white/50"> · 45 sn’de yenilenir</span>
            </p>
          ) : (
            <p className="mt-4 text-[11px] text-white/70">Veriler yükleniyor…</p>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((kpi) => (
          <article
            key={kpi.label}
            className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm"
          >
            <div className={`mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl ${kpi.warn ? "bg-amber-50 text-amber-600" : "bg-slate-50 text-slate-500"}`}>
              <kpi.icon className="h-4 w-4" />
            </div>
            <p className={`text-xl font-bold tabular-nums tracking-tight ${kpi.warn ? "text-amber-700" : "text-slate-900"}`}>
              {kpi.value}
            </p>
            <p className="text-xs font-medium text-slate-700">{kpi.label}</p>
            <p className="text-[11px] text-slate-400">{kpi.hint}</p>
          </article>
        ))}
      </div>

      {attention.length > 0 ? (
        <div className="flex flex-col gap-2">
          {attention.map((item) => (
            <button
              key={item.text}
              type="button"
              onClick={() => onOpen(item.onOpen)}
              className="flex min-h-12 items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 text-left text-sm font-medium text-amber-900"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="flex-1">{item.text}</span>
              <ArrowRight className="h-4 w-4 shrink-0 opacity-70" />
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-3 lg:gap-4">
        {APPS.map((app) => {
          const block = summary?.[app.id];
          return (
            <SystemCard
              key={app.id}
              appId={app.id}
              name={app.name}
              description={app.description}
              accent={app.accent}
              Icon={app.icon}
              url={getAppUrl(app.id, settings)}
              block={block}
              loading={loading && !summary}
              onOpen={() => onOpen(app.id)}
            />
          );
        })}
      </div>
    </div>
  );
}

function HeroStat({ label, short, value }: { label: string; short: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/12 px-1 py-3 text-center sm:px-3 sm:py-4">
      <p className="text-xl font-bold tabular-nums sm:text-3xl">{value}</p>
      <p className="mt-1 text-[11px] font-medium text-white/80 sm:hidden">{short}</p>
      <p className="mt-1 hidden text-xs font-medium text-white/80 sm:block">{label}</p>
    </div>
  );
}

function SystemCard({
  appId,
  name,
  description,
  accent,
  Icon,
  url,
  block,
  loading,
  onOpen,
}: {
  appId: AppId;
  name: string;
  description: string;
  accent: string;
  Icon: LucideIcon;
  url: string;
  block?: AppSummary;
  loading: boolean;
  onOpen: () => void;
}) {
  const online = block?.online;
  const stats =
    appId === "depo"
      ? [
          { label: "Depo", value: dash(block?.warehouseCount) },
          { label: "Ürün", value: dash(block?.productCount) },
          { label: "Stok adet", value: dash(block?.totalUnits) },
          { label: "Stok değeri", value: dash(block?.totalStockValue, compactMoney) },
          { label: "Giriş bugün", value: dash(block?.todayQtyIn ?? block?.todayIn) },
          { label: "Çıkış bugün", value: dash(block?.todayQtyOut ?? block?.todayOut) },
        ]
      : appId === "izin"
        ? [
            { label: "Toplam izin", value: dash(block?.totalLeaves) },
            { label: "Bekleyen", value: dash(block?.pendingLeaves) },
            { label: "Onaylı", value: dash(block?.approvedLeaves) },
            { label: "Sahada", value: dash(block?.attendancePresent) },
            { label: "İzinde", value: dash(block?.onLeaveToday ?? block?.attendanceLeave) },
            { label: "Eksik", value: dash(block?.attendanceAbsent) },
          ]
        : [
            { label: "Bugün adet", value: dash(block?.todayTotal) },
            { label: "Dün", value: dash(block?.yesterdayTotal) },
            { label: "Hafta", value: dash(block?.weekTotal) },
            { label: "Verimlilik", value: block?.avgEfficiency != null ? `%${block.avgEfficiency}` : "—" },
            { label: "Aktif çalışan", value: dash(block?.activeToday ?? block?.workerCount) },
            { label: "Kullanıcı", value: dash(block?.userCount) },
          ];
  const utuStats =
    appId === "uretim"
      ? [
          { label: "Optik", value: dash(block?.utuPaketOptik) },
          { label: "Ütü", value: dash(block?.utuPaketUtu) },
          { label: "Paketleme", value: dash(block?.utuPaketPaketleme) },
          { label: "Paket bugün", value: dash(block?.utuPaketToday) },
        ]
      : [];

  return (
    <article className="flex flex-col overflow-hidden rounded-[1.35rem] border border-slate-200 bg-white shadow-sm">
      <div className={`h-1.5 ${accent}`} />
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="mb-3 flex items-start gap-3">
          <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${accent} text-white`}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 className="text-[15px] font-semibold leading-snug text-slate-900">{name}</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  loading
                    ? "bg-slate-100 text-slate-400"
                    : online
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${loading ? "bg-slate-300" : online ? "bg-emerald-500" : "bg-slate-400"}`} />
                {loading ? "…" : online ? "Bağlı" : "Kapalı"}
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{description}</p>
          </div>
        </div>

        <dl className="mb-3 grid grid-cols-2 gap-2 text-sm">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl bg-slate-50 px-2.5 py-2.5">
              <dt className="text-[10px] leading-4 text-slate-500">{stat.label}</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800">{stat.value}</dd>
            </div>
          ))}
        </dl>

        {utuStats.length > 0 ? (
          <>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Ütü-Paket</p>
            <dl className="mb-4 grid grid-cols-2 gap-2 text-sm">
              {utuStats.map((stat) => (
                <div key={stat.label} className="rounded-xl bg-slate-50 px-2.5 py-2.5">
                  <dt className="text-[10px] leading-4 text-slate-500">{stat.label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800">{stat.value}</dd>
                </div>
              ))}
            </dl>
            {block?.utuPaketTarget ? (
              <p className="mb-4 text-xs text-slate-500">Hedef {dash(block.utuPaketTarget)} paket</p>
            ) : null}
          </>
        ) : null}

        {!online && block?.error ? <p className="mb-3 text-xs text-rose-600">{block.error}</p> : null}

        <div className="mt-auto flex gap-2">
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-brand-600 px-3 text-sm font-semibold text-white hover:bg-brand-500"
          >
            Programa gir
            <ArrowRight className="h-4 w-4" />
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            title="Yeni sekmede aç"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    </article>
  );
}
