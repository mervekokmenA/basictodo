# Yayın adımları (yalnız senin yapabileceklerin)

## 1. Hesaplar
- Google Play Console (tek seferlik 25 $). Ödeme profili, vergi ve banka bilgisi.
- Apple Developer Program (yıllık 99 $). App Store Connect > Business: Paid Apps sözleşmesi, vergi, banka.
- Expo hesabı (derleme ve imza).
- Yeni bireysel Play hesabı: üretimden önce 12 testçiyle 14 gün kapalı test.

## 2. Sunucu
```bash
cd games/server
npm ci && npm run keygen        # iki satırı sakla
DATABASE_URL=... npm run migrate
```
- Yayınla: Vercel (kök klasör `games/server`) veya `Dockerfile`.
- Ortam değişkenleri: `.env.example`. `SUPPORT_EMAIL` ve `PUBLISHER_NAME` doldur.
- Denetle: `/health`, `/privacy`, `/terms`, `/support`.

## 3. Mağaza anahtarları
- Google: Cloud'da servis hesabı aç, "Google Play Android Developer API" etkinleştir, Play Console > Kullanıcılar'dan finans ve sipariş izni ver, JSON'u `GOOGLE_SERVICE_ACCOUNT` yap.
- Apple: Users and Access > Integrations > In-App Purchase anahtarı; `.p8`, Key ID, Issuer ID.

## 4. Uygulamalar (her oyun için: cay, coffee, basket)
- Konsollarda uygulama aç. Kimlikler `app.config.js` içinde.
- `products.csv` ürünlerini birebir aynı kimlikle oluştur, etkinleştir.
- Apple: her ürüne `<oyun>/iap-review.jpg` ekle; ürünleri ilk sürümle birlikte incelemeye gönder.

## 5. Derle ve yükle
```bash
cd games/mobile && npm ci && npm i -g eas-cli && eas login
GAME=cay eas init                       # projectId'yi EAS_PROJECT_ID_CAY yap
eas env:create --environment production --name API_URL --value https://SUNUCU
eas env:create --environment production --name VERIFY_PUBLIC_KEY --value ...
eas env:create --environment production --name EAS_PROJECT_ID_CAY --value ...
eas build --profile production-cay --platform all
eas submit --profile production-cay --platform all
```
- Dinamik ayar olduğu için `eas init` kimliği elle girilir.
- Google'a ilk AAB'yi Play Console'dan elle yükle.
- İmza anahtarlarını EAS üretir ve saklar.

## 6. Mağaza sayfası
- Metinler: `listings.json`. Görseller: `<oyun>/` (simge, öne çıkan görsel, ekran görüntüleri).
- Formlar: `FORMLAR.md`.
- Ekran görüntüleri web önizlemesinden alındı; gerçek cihazdakilerle karşılaştır.

## 7. Yayından önce gerçek telefonda
- Sandbox / lisans testçisiyle her ürünü satın al.
- Uçak modunda satın alma sonrası yeniden açmayı dene.
- Geri yükleme, iade, veri silme.
