# Lezzet Oyunları (Expo / React Native)

Tek kod, üç uygulama: `GAME=cay|coffee|basket`.

```bash
npm ci
GAME=cay npx expo run:android     # veya run:ios
npm test                          # uygulama
npm --prefix ../server ci && npm run test:server
npm run assets                    # ses, simge, öne çıkan görsel
```

Satın alma yalnız `API_URL` (https) ve `VERIFY_PUBLIC_KEY` varsa açılır.

- Mimari: `../ARCHITECTURE.md`
- Güvenlik: `../SECURITY.md`
- Yayın: `store/YAYIN.md`
