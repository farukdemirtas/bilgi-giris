import { useState } from "react";
import { APPS, type AppId } from "../apps";
import { saveSettings, type HubSettings, type UrlMode } from "../settings";

type Props = {
  settings: HubSettings;
  onChange: (next: HubSettings) => void;
};

const MODES: { id: UrlMode; title: string; hint: string }[] = [
  { id: "live", title: "Canlı sunucu", hint: "takip / izin / depo.yesilimajtekstil.com" },
  { id: "local", title: "Bu bilgisayar", hint: "localhost:3002 / 5174 / 5173" },
  { id: "custom", title: "Özel adres", hint: "Aşağıdaki alanlara kendi URL’lerinizi yazın" },
];

export default function SettingsPage({ settings, onChange }: Props) {
  const [draft, setDraft] = useState<HubSettings>(settings);
  const [saved, setSaved] = useState(false);

  function update(next: HubSettings) {
    setDraft(next);
    setSaved(false);
  }

  function persist() {
    saveSettings(draft);
    onChange(draft);
    setSaved(true);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 pb-6 sm:gap-6 sm:p-8">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Bağlantı ayarları</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Panel, seçilen adresi çerçeve içinde açar. Yerelde üretim 3002, izin 5174, depo 5173 portundadır.
        </p>
      </div>

      <div className="grid gap-3">
        {MODES.map((mode) => (
          <label
            key={mode.id}
            className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
              draft.mode === mode.id
                ? "border-brand-300 bg-brand-50"
                : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <input
              type="radio"
              name="url-mode"
              className="mt-1 h-4 w-4 accent-brand-600"
              checked={draft.mode === mode.id}
              onChange={() => update({ ...draft, mode: mode.id })}
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900">{mode.title}</span>
              <span className="text-xs text-slate-500">{mode.hint}</span>
            </span>
          </label>
        ))}
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        {APPS.map((app) => (
          <div key={app.id}>
            <label className="mb-1 block text-sm font-medium text-slate-700">{app.name}</label>
            <input
              type="url"
              inputMode="url"
              value={draft.custom[app.id] ?? (draft.mode === "local" ? app.localUrl : app.productionUrl)}
              onChange={(e) =>
                update({
                  ...draft,
                  mode: "custom",
                  custom: { ...draft.custom, [app.id as AppId]: e.target.value },
                })
              }
              className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-900 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:text-sm"
            />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={persist}
          className="min-h-11 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500"
        >
          Kaydet
        </button>
        {saved ? <span className="text-sm text-brand-700">Kaydedildi. Açık sekmeleri yenileyin.</span> : null}
      </div>
    </div>
  );
}
