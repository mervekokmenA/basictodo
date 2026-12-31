# Lezzet Games (JavaScript)

Three mobile games from one Expo / React Native codebase. iOS and Android only.

| Game | `GAME` |
|---|---|
| Çay Ocağı / Tea Stall | `cay` |
| Coffee Cart | `coffee` |
| Basket Bistro / Sepet Mutfağı | `basket` |

```sh
npm ci
npm test                 # logic and screen tests
npm run test:server
GAME=cay npm run android  # or: npm run ios (Mac)
```

Native folders are generated: `GAME=cay npx expo prebuild --clean`.

## Store builds

- Set `VERIFY_URL` to the deployed `../server/verify.mjs`. Without it nothing is granted.
- `MARKET=amazon|huawei|samsung` hides the shop (no billing SDK for those).
- The generated Android release is **debug-signed**. Use your own keystore (or EAS Build) to publish.
- Create the product ids from `src/logic/economy.js` in both stores.
