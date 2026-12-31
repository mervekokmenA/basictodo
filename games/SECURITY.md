# Güvenlik katmanları

| Katman | Önlem |
|---|---|
| Aktarım | Yalnız HTTPS; Android düz metin kapalı; HSTS |
| Satın alma | Mağaza API'siyle sunucu doğrulaması |
| Yanıt sahteciliği | Ed25519 imza + tek kullanımlık nonce |
| Tekrar kullanım | Jeton özeti defteri (tüketilen ürün en çok 2 kurulum) |
| İade | Kalıcı ürün geri alınır (geri yükleme/açılışta) |
| Girdi | Katalog listesi, biçim denetimi, 8 KB sınır |
| Kötüye kullanım | IP başına dakikada 30 istek (her sunucu kopyasında ayrı) |
| Cihaz kaydı | HMAC + yedek; anahtar Keychain/Keystore'da; bulut yedeği kapalı |
| Uygulama | R8 küçültme; gereksiz izinler engelli |
| Sırlar | Yalnız sunucu ortam değişkenlerinde; depoda yok |
| Gizlilik | Reklam, analiz, takip yok; günlükler jetonsuz |

## Sınırlar
- Root'lu cihazda oyun içi altın değiştirilebilir (kayıt cihazda).
- Play Integrity / App Attest yok.
- Tüketilen ürün iadesi altını geri almaz.
- Bağımsız sızma testi yapılmadı.
