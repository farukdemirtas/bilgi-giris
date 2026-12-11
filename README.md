# Yeşil İmaj Tekstil — Tek Giriş Yönetici Paneli

Depo, izin ve üretim sistemlerini **tek ekrandan** açıp yönetmek için giriş kapısı.

- Depo & Stok: https://depo.yesilimajtekstil.com
- İzin Takip: https://izin.yesilimajtekstil.com
- Üretim Takip: https://takip.yesilimajtekstil.com

Soldaki menüden sistemi seçin; uygulama panelin içinde açılır. Oturumlar sekmeler arasında korunur. İsterseniz sağ üstten yeni sekmede de açabilirsiniz.

## Çalıştırma

```bash
cd tekgiriş
npm install
copy .env.example .env
npm run dev
```

Adres: http://localhost:5180

Varsayılan giriş: `admin` / `admin123`  
Şifreyi `.env` içindeki `VITE_ADMIN_PASSWORD` ile değiştirin.

## Bağlantı kipleri

Panelde **Bağlantılar** menüsü:

- **Canlı sunucu:** üretim domain’leri (varsayılan)
- **Bu bilgisayar:** localhost (depo `5173`, izin `5174`, üretim `3002`)
- **Özel adres:** kendi URL’leriniz

Yerelde üç uygulamayı aynı anda çalıştırırken izin takibinin Vite portunu `5174` yapın; aksi halde depo ile `5173` çakışır.

## Üretim

```bash
npm run build
```

Çıktı `dist/` altındadır. Örnek Nginx: `deploy/nginx-giris.yesilimajtekstil.conf`.
