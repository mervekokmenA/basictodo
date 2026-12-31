# Mimari

```
mobile/src
  app/       ekranlar (expo-router)
  ui/        görsel bileşenler, çizimler, tema
  state/     GameProvider (kayıt), ShopProvider (mağaza)
  services/  doğrulama istemcisi, ses, kayıt tutma, bağlantılar
  data/      HMAC'li kayıt deposu, Keychain/Keystore anahtarları
  config/    ortam ayarları (tek okuma noktası)
  domain/    saf oyun kuralları ve veri modeli (React yok)
server/src
  app.mjs      bağımlılıkları kurar
  http.mjs     yollar, hız sınırı, güvenlik başlıkları
  service.mjs  giriş denetimi, mağaza sorgusu, defter, imza
  stores/      Google Play ve App Store istemcileri
  ledger.mjs   satın alma defteri (Postgres)
  config.mjs   ortam denetimi
```

Bağımlılık yönü: app → state → services/data → domain. `__tests__/architecture.test.js` denetler.

## Veri modeli
- Cihaz: `domain/save.js` (sürümlü, göç destekli).
- Sunucu: `server/schema.sql` (`purchase_claims`).

## Satın alma akışı
1. Mağaza ödemeyi alır.
2. Uygulama, tek kullanımlık `nonce` ile sunucuya sorar.
3. Sunucu Google/Apple'a sorar, deftere yazar, yanıtı imzalar.
4. Uygulama imzayı doğrular, ürünü verir, kaydeder.
5. Kayıt başarılıysa işlem kapatılır. Aksi halde sonraki açılışta yeniden denenir.

## Hata yönetimi
- Ağ: zaman aşımı, 3 deneme.
- Kayıt: yedek kopya, onarım bildirimi.
- Ekran: hata sınırı. Genel hatalar `services/logger.js`.
- Sunucu: emin değilse 502; asla onaylamaz.
