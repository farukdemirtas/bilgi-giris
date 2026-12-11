import type { LucideIcon } from "lucide-react";
import { CalendarDays, Factory, Warehouse } from "lucide-react";

export type AppId = "depo" | "izin" | "uretim";

export type AppDef = {
  id: AppId;
  name: string;
  short: string;
  description: string;
  features: string[];
  productionUrl: string;
  localUrl: string;
  icon: LucideIcon;
  accent: string;
  accentSoft: string;
};

export const APPS: AppDef[] = [
  {
    id: "uretim",
    name: "Üretim Takip",
    short: "Üretim",
    description: "Günlük üretim tablosu, prosesler, analitik ve Excel aktarımı.",
    features: ["Günlük tablo", "Çalışanlar", "Toplu giriş", "Analitik"],
    productionUrl: "https://takip.yesilimajtekstil.com",
    localUrl: "http://localhost:3002",
    icon: Factory,
    accent: "bg-teal-600",
    accentSoft: "bg-teal-50 text-teal-700",
  },
  {
    id: "izin",
    name: "İzin Takip",
    short: "İzin",
    description: "Personel izin talepleri, onay süreci, takvim ve yoklama.",
    features: ["İzin talebi", "Onay / red", "Takvim", "Personel yönetimi"],
    productionUrl: "https://izin.yesilimajtekstil.com",
    localUrl: "http://localhost:5174",
    icon: CalendarDays,
    accent: "bg-indigo-600",
    accentSoft: "bg-indigo-50 text-indigo-700",
  },
  {
    id: "depo",
    name: "Depo & Stok Takip",
    short: "Depo",
    description: "Stok kartları, depo hareketleri, kesimhane, sevkiyat ve raporlar.",
    features: ["Stok ve depo", "Kesimhane / METO", "Sevkiyat", "Analiz ve rapor"],
    productionUrl: "https://depo.yesilimajtekstil.com",
    localUrl: "http://localhost:5173",
    icon: Warehouse,
    accent: "bg-emerald-600",
    accentSoft: "bg-emerald-50 text-emerald-700",
  },
];

export function getApp(id: AppId) {
  return APPS.find((app) => app.id === id)!;
}
