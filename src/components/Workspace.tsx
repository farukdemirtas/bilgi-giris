import { ExternalLink, RefreshCw } from "lucide-react";
import { APPS, type AppId } from "../apps";
import { getAppUrl, type HubSettings } from "../settings";

type Props = {
  activeId: AppId;
  loaded: Partial<Record<AppId, boolean>>;
  launchSrc: Partial<Record<AppId, string>>;
  settings: HubSettings;
  reloadToken: Partial<Record<AppId, number>>;
  onReload: (id: AppId) => void;
};

export default function Workspace({ activeId, loaded, launchSrc, settings, reloadToken, onReload }: Props) {
  const active = APPS.find((app) => app.id === activeId)!;
  const url = getAppUrl(activeId, settings);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
      <div className="hidden h-12 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-2 sm:px-3 lg:flex">
        <span className="min-w-0 truncate text-sm font-medium text-slate-800">{active.short}</span>
        <span className="hidden min-w-0 truncate text-xs text-slate-400 sm:inline">{url}</span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => onReload(activeId)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Yenile</span>
          </button>
          <a
            href={launchSrc[activeId] || url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Yeni sekme</span>
          </a>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 bg-slate-100">
        {APPS.map((app) => {
          const src = launchSrc[app.id];
          if (!loaded[app.id] || !src) return null;
          return (
            <iframe
              key={`${app.id}-${reloadToken[app.id] ?? 0}`}
              title={app.name}
              src={src}
              className={`absolute inset-0 h-full w-full border-0 bg-white ${
                app.id === activeId ? "z-10" : "invisible pointer-events-none z-0"
              }`}
              allow="clipboard-read; clipboard-write"
            />
          );
        })}

        {!loaded[activeId] || !launchSrc[activeId] ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">Programa giriş yapılıyor…</div>
        ) : null}
      </div>
    </div>
  );
}
