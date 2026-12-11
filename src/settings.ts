import { APPS, type AppId } from "./apps";

const STORAGE_KEY = "tekgiris-settings-v2";

export type UrlMode = "live" | "local" | "custom";

export type HubSettings = {
  mode: UrlMode;
  custom: Partial<Record<AppId, string>>;
};

const DEFAULTS: HubSettings = {
  mode: typeof window !== "undefined" && !["localhost", "127.0.0.1"].includes(window.location.hostname) ? "live" : "local",
  custom: {},
};

export function loadSettings(): HubSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as HubSettings;
    if (parsed.mode !== "live" && parsed.mode !== "local" && parsed.mode !== "custom") {
      return DEFAULTS;
    }
    return { mode: parsed.mode, custom: parsed.custom ?? {} };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings: HubSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function getAppUrl(id: AppId, settings: HubSettings = loadSettings()): string {
  const app = APPS.find((item) => item.id === id)!;
  if (settings.mode === "custom") {
    const custom = settings.custom[id]?.trim();
    if (custom) return custom.replace(/\/$/, "");
  }
  if (settings.mode === "local") return app.localUrl;
  return app.productionUrl;
}
