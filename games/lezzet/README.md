# Lezzet Games

The games now live in `../mobile` (JavaScript). This Flutter version is the earlier one.

Three games, one Flutter codebase. All art and sound are drawn/synthesized in code.

| Game | Entry point | Android flavor |
|---|---|---|
| Çay Ocağı / Tea Stall | `lib/main_cay.dart` | `cay` |
| Kahve Arabası / Coffee Cart | `lib/main_coffee.dart` | `coffee` |
| Sepet Mutfağı / Basket Bistro | `lib/main_basket.dart` | `basket` |

```sh
flutter test
node --test server/*.test.mjs
flutter run --flavor cay -t lib/main_cay.dart
flutter build appbundle --flavor cay -t lib/main_cay.dart \
  --dart-define=VERIFY_URL=https://YOUR-SERVER/verify
```

## Markets

```sh
tool/build.sh cay play       # Google Play bundle
tool/build.sh cay appstore   # iOS, needs a Mac and an Apple developer account
tool/build.sh cay amazon     # also: huawei, samsung (no in-app purchases)
```

For Apple, set `APPLE_KEY`, `APPLE_KEY_ID`, `APPLE_ISSUER_ID` on the server and
create the same product ids in App Store Connect.

## Before publishing

1. Create `android/key.properties` (storeFile, storePassword, keyAlias, keyPassword).
2. In Play Console create, per app: `coins_small`, `coins_medium`, `coins_large`
   (consumable), `starter_pack`, `theme_gold` (one-time).
3. Deploy `server/verify.mjs` behind HTTPS with `GOOGLE_SERVICE_ACCOUNT` set.
   Without `VERIFY_URL`, purchases are never granted and nothing is consumed.
4. Publish a privacy policy.

## Security notes

- Saves are HMAC-checked with a backup copy. This deters casual editing only.
- Purchases are verified server-side and granted once per receipt.
- The server rate limit is per instance and in memory.

## Not included

- Ads, leaderboards, cloud save.
- Amazon, Huawei and Samsung billing SDKs.
