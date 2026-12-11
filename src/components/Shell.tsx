import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  LayoutGrid,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Shield,
  X,
  type LucideIcon,
} from "lucide-react";
import { APPS, type AppId } from "../apps";
import { hubApi } from "../api";
import { useAuth } from "../auth";
import { getAppUrl, loadSettings, type HubSettings } from "../settings";
import OverviewPage from "../pages/OverviewPage";
import SettingsPage from "../pages/SettingsPage";
import YonetimPage from "../pages/YonetimPage";
import Workspace from "./Workspace";

type View = "home" | "settings" | "yonetim" | AppId;

export default function Shell() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [view, setView] = useState<View>("home");
  const [activeApp, setActiveApp] = useState<AppId>("uretim");
  const [settings, setSettings] = useState<HubSettings>(() => loadSettings());
  const [loaded, setLoaded] = useState<Partial<Record<AppId, boolean>>>({});
  const [launchSrc, setLaunchSrc] = useState<Partial<Record<AppId, string>>>({});
  const [reloadToken, setReloadToken] = useState<Partial<Record<AppId, number>>>({});

  async function launch(id: AppId, force = false) {
    if (!force && launchSrc[id]) return;
    const mode = settings.mode === "live" ? "live" : "local";
    const base = getAppUrl(id, settings);
    try {
      const { ticket } = await hubApi<{ ticket: string }>("/sso/ticket", {
        method: "POST",
        json: { app: id, mode },
      });
      const joiner = base.includes("?") ? "&" : "?";
      setLaunchSrc((prev) => ({ ...prev, [id]: `${base}${joiner}sso=${encodeURIComponent(ticket)}` }));
    } catch {
      setLaunchSrc((prev) => ({ ...prev, [id]: base }));
    }
    setLoaded((prev) => ({ ...prev, [id]: true }));
  }

  function openApp(id: AppId) {
    setActiveApp(id);
    setView(id);
    setMenuOpen(false);
    void launch(id);
  }

  function go(next: View) {
    setView(next);
    setMenuOpen(false);
  }

  function reloadActive() {
    setReloadToken((prev) => ({ ...prev, [activeApp]: (prev[activeApp] ?? 0) + 1 }));
    void launch(activeApp, true);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "1") openApp("uretim");
      if (e.key === "2") openApp("izin");
      if (e.key === "3") openApp("depo");
      if (e.key === "0") go("home");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settings, launchSrc]);

  useEffect(() => {
    document.body.classList.toggle("overflow-hidden", menuOpen);
    return () => document.body.classList.remove("overflow-hidden");
  }, [menuOpen]);

  const isAppView = view !== "home" && view !== "settings" && view !== "yonetim";
  const title =
    view === "home"
      ? "Özet"
      : view === "settings"
        ? "Bağlantılar"
        : view === "yonetim"
          ? "Yönetim"
          : APPS.find((a) => a.id === view)?.short;

  const navBtn = (active: boolean) =>
    `flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium touch-manipulation ${
      active ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"
    }`;

  const appUrl = getAppUrl(activeApp, settings);
  const appSrc = launchSrc[activeApp] || appUrl;
  const sideProps = { view, user, navBtn, go, openApp, logout };

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-slate-50">
      <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-4">
          <img src="/logo.png" alt="" className="h-10 w-10 rounded-lg object-cover ring-1 ring-slate-200" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">Yeşil İmaj Tekstil</p>
            <p className="text-xs text-slate-500">Yönetici paneli</p>
          </div>
        </div>
        <SideNav {...sideProps} />
      </aside>

      {menuOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          aria-label="Menüyü kapat"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,86vw)] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 lg:hidden ${
          menuOpen ? "translate-x-0" : "pointer-events-none -translate-x-full"
        }`}
        aria-hidden={!menuOpen}
        inert={!menuOpen || undefined}
      >
        <div className="flex min-h-16 items-center gap-3 border-b border-slate-200 px-4 pt-[env(safe-area-inset-top)]">
          <img src="/logo.png" alt="" className="h-10 w-10 rounded-lg object-cover ring-1 ring-slate-200" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">Yeşil İmaj Tekstil</p>
            <p className="text-xs text-slate-500">Yönetici paneli</p>
          </div>
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl hover:bg-slate-100"
            onClick={() => setMenuOpen(false)}
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <SideNav {...sideProps} />
      </aside>

      <div
        className={`flex min-h-0 min-w-0 flex-1 flex-col ${
          isAppView ? "" : "pb-[calc(4.35rem+env(safe-area-inset-bottom))] lg:pb-0"
        }`}
      >
        <header className="z-20 flex min-h-14 shrink-0 items-center gap-1 border-b border-slate-200 bg-white/95 px-1.5 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
          {isAppView ? (
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl hover:bg-slate-100"
              onClick={() => go("home")}
              aria-label="Özete dön"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl hover:bg-slate-100"
              onClick={() => setMenuOpen(true)}
              aria-label="Menü"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{title}</p>
          {isAppView ? (
            <>
              <button
                type="button"
                onClick={reloadActive}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
                aria-label="Yenile"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <a
                href={appSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
                aria-label="Yeni sekmede aç"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </>
          ) : (
            <button
              type="button"
              onClick={() => go("yonetim")}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium ${
                view === "yonetim" ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Shield className="h-4 w-4" />
              Yönetim
            </button>
          )}
        </header>

        <div className={view === "home" ? "min-h-0 flex-1 overflow-auto" : "hidden"}>
          <OverviewPage settings={settings} onOpen={openApp} />
        </div>
        <div className={view === "yonetim" ? "min-h-0 flex-1 overflow-auto" : "hidden"}>
          <YonetimPage settings={settings} />
        </div>
        <div className={view === "settings" ? "min-h-0 flex-1 overflow-auto" : "hidden"}>
          <SettingsPage
            settings={settings}
            onChange={(next) => {
              setSettings(next);
              setLaunchSrc({});
              setLoaded({});
            }}
          />
        </div>
        <div className={isAppView ? "flex min-h-0 min-w-0 flex-1 overflow-hidden" : "hidden"}>
          <Workspace
            activeId={activeApp}
            loaded={loaded}
            launchSrc={launchSrc}
            settings={settings}
            reloadToken={reloadToken}
            onReload={(id) => {
              setReloadToken((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
              void launch(id, true);
            }}
          />
        </div>
      </div>

      {isAppView ? null : (
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          <MobileNavBtn label="Özet" active={view === "home"} onClick={() => go("home")} icon={LayoutGrid} />
          {APPS.map((app) => (
            <MobileNavBtn
              key={app.id}
              label={app.short}
              active={(view as View) === app.id}
              onClick={() => openApp(app.id)}
              icon={app.icon}
            />
          ))}
        </nav>
      )}
    </div>
  );
}

function SideNav({
  view,
  user,
  navBtn,
  go,
  openApp,
  logout,
}: {
  view: View;
  user: string | null;
  navBtn: (active: boolean) => string;
  go: (next: View) => void;
  openApp: (id: AppId) => void;
  logout: () => void;
}) {
  return (
    <>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Panel</p>
        <button type="button" onClick={() => go("home")} className={navBtn(view === "home")}>
          <LayoutGrid className="h-5 w-5 shrink-0" />
          Özet
        </button>
        <button type="button" onClick={() => go("yonetim")} className={navBtn(view === "yonetim")}>
          <Shield className="h-5 w-5 shrink-0" />
          Yönetim
        </button>

        <p className="mt-4 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Programlar</p>
        {APPS.map((app) => {
          const Icon = app.icon;
          return (
            <button key={app.id} type="button" onClick={() => openApp(app.id)} className={navBtn(view === app.id)}>
              <Icon className="h-5 w-5 shrink-0" />
              {app.short}
            </button>
          );
        })}

        <p className="mt-4 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Ayar</p>
        <button type="button" onClick={() => go("settings")} className={navBtn(view === "settings")}>
          <Settings className="h-5 w-5 shrink-0" />
          Bağlantılar
        </button>
      </nav>

      <div className="border-t border-slate-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="truncate px-2 text-xs text-slate-500">{user}</p>
        <button
          type="button"
          onClick={logout}
          className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          <LogOut className="h-5 w-5" />
          Çıkış
        </button>
      </div>
    </>
  );
}

function MobileNavBtn({
  label,
  active,
  onClick,
  icon: Icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: LucideIcon;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium touch-manipulation ${
        active ? "text-brand-700" : "text-slate-400"
      }`}
    >
      <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${active ? "bg-brand-50" : ""}`}>
        <Icon className="h-5 w-5" />
      </span>
      {label}
    </button>
  );
}
