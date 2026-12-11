import { useState, type FormEvent } from "react";
import { useAuth } from "../auth";

export default function LoginPage() {
  const { login } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login("yesil", password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş başarısız");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 items-center justify-center overflow-auto bg-gradient-to-b from-emerald-50 via-slate-50 to-white px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center sm:mb-8">
          <img
            src="/logo.png"
            alt="Yeşil İmaj Tekstil"
            className="mb-4 h-16 w-16 rounded-2xl bg-white object-cover shadow-md ring-1 ring-slate-200 sm:h-20 sm:w-20"
          />
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Yeşil İmaj Tekstil</h1>
          <p className="mt-1 text-sm text-slate-500">Süper yönetici paneli</p>
        </div>

        <form onSubmit={onSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <p className="mb-5 text-center text-sm leading-6 text-slate-500">
            Üretim, izin ve depo özetleri bu panelde. Tek giriş ile üç programa da şifresiz geçilir.
          </p>
          <input type="text" name="username" value="yesil" autoComplete="username" readOnly hidden />
          <label className="mb-1 block text-sm font-medium text-slate-700">Şifre</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="mb-5 min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            placeholder="••••••••"
            required
          />
          {error ? (
            <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-xl bg-brand-600 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-brand-500 disabled:opacity-50"
          >
            {busy ? "Giriş…" : "Giriş Yap"}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Yeşil İmaj Tekstil
        </p>
      </div>
    </div>
  );
}
