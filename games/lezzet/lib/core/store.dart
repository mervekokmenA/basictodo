import 'dart:async';
import 'dart:convert';
import 'dart:io' show HttpClient;

import 'package:flutter/foundation.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:in_app_purchase_android/in_app_purchase_android.dart';
import 'package:in_app_purchase_storekit/store_kit_2_wrappers.dart';

import 'app_state.dart';

class Product {
  const Product(this.id, this.coins, this.consumable, this.tr, this.en);
  final String id, tr, en;
  final int coins;
  final bool consumable;
}

const products = [
  Product('coins_small', 500, true, '500 altın', '500 coins'),
  Product('coins_medium', 1800, true, '1800 altın', '1800 coins'),
  Product('coins_large', 5000, true, '5000 altın', '5000 coins'),
  Product('starter_pack', 1000, false, 'Başlangıç paketi', 'Starter pack'),
  Product('theme_gold', 0, false, 'Altın tema', 'Golden theme'),
];

const verifyUrl = String.fromEnvironment('VERIFY_URL');

/// Which market this build is for: play (also the App Store), amazon, huawei,
/// samsung. Only Google and Apple billing exist; other markets hide the shop.
const market = String.fromEnvironment('MARKET', defaultValue: 'play');
const shopEnabled = market == 'play';

bool get _ios => defaultTargetPlatform == TargetPlatform.iOS;

/// Asks our server whether Google really sold this. Fails closed.
Future<bool> verifyPurchase(
  String package,
  String productId,
  String token,
) async {
  if (kIsWeb || !verifyUrl.startsWith('https://')) return false;
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
  try {
    final req = await client.postUrl(Uri.parse(verifyUrl));
    req.headers.set('content-type', 'application/json');
    req.write(
      jsonEncode({
        'platform': _ios ? 'ios' : 'android',
        'packageName': package,
        'productId': productId,
        'token': token,
      }),
    );
    final res = await req.close().timeout(const Duration(seconds: 15));
    final body = await res.transform(utf8.decoder).join();
    return res.statusCode == 200 && jsonDecode(body)['valid'] == true;
  } catch (_) {
    return false;
  } finally {
    client.close(force: true);
  }
}

class Store extends ChangeNotifier {
  Store(this.app);
  final AppState app;
  bool available = false;
  Map<String, ProductDetails> details = {};
  String? message;
  StreamSubscription<List<PurchaseDetails>>? _sub;

  Future<void> init() async {
    if (kIsWeb || !shopEnabled) return;
    try {
      final iap = InAppPurchase.instance;
      _sub = iap.purchaseStream.listen(
        _onPurchases,
        onError: (_) {
          message = 'error';
          notifyListeners();
        },
      );
      available = await iap.isAvailable();
      if (available) {
        final r = await iap.queryProductDetails(
          products.map((p) => p.id).toSet(),
        );
        details = {for (final d in r.productDetails) d.id: d};
        // Retry anything paid for but not yet verified and consumed.
        if (_ios) {
          // Restoring asks for the Apple ID password, so only retry what is unfinished.
          await _retryApple();
        } else {
          await iap.restorePurchases();
        }
      }
    } catch (_) {
      available = false;
    }
    notifyListeners();
  }

  Future<void> _retryApple() async {
    for (final tx in await SK2Transaction.unfinishedTransactions()) {
      if (await verifyPurchase(app.packageName, tx.productId, tx.id)) {
        grant(tx.productId, tx.id);
        final id = int.tryParse(tx.id);
        if (id != null) await SK2Transaction.finish(id);
      }
    }
  }

  Future<void> buy(Product p) async {
    final d = details[p.id];
    if (!available || d == null) return;
    try {
      final param = PurchaseParam(productDetails: d);
      final iap = InAppPurchase.instance;
      p.consumable
          ? await iap.buyConsumable(
              purchaseParam: param,
              // On Android we consume only after the server verified it.
              autoConsume: defaultTargetPlatform != TargetPlatform.android,
            )
          : await iap.buyNonConsumable(purchaseParam: param);
    } catch (_) {
      message = 'error';
      notifyListeners();
    }
  }

  Future<void> restore() async {
    try {
      if (available) await InAppPurchase.instance.restorePurchases();
    } catch (_) {
      message = 'error';
      notifyListeners();
    }
  }

  Future<void> _onPurchases(List<PurchaseDetails> list) async {
    for (final p in list) {
      var finish = p.status != PurchaseStatus.pending;
      if (p.status == PurchaseStatus.purchased ||
          p.status == PurchaseStatus.restored) {
        // Apple is verified by transaction id, Google by purchase token.
        final token = _ios
            ? p.purchaseID ?? ''
            : p.verificationData.serverVerificationData;
        final ok = await verifyPurchase(app.packageName, p.productID, token);
        if (ok) {
          grant(
            p.productID,
            p.purchaseID ?? p.verificationData.serverVerificationData,
          );
        } else {
          // Leave it unfinished: the store redelivers and we retry.
          finish = false;
          message = 'unverified';
        }
      } else if (p.status == PurchaseStatus.error) {
        message = 'error';
      }
      if (finish) await _finish(p);
    }
    notifyListeners();
  }

  Future<void> _finish(PurchaseDetails p) async {
    try {
      final consumable = products.any(
        (x) => x.id == p.productID && x.consumable,
      );
      final paid =
          p.status == PurchaseStatus.purchased ||
          p.status == PurchaseStatus.restored;
      if (consumable &&
          paid &&
          defaultTargetPlatform == TargetPlatform.android) {
        await InAppPurchase.instance
            .getPlatformAddition<InAppPurchaseAndroidPlatformAddition>()
            .consumePurchase(p);
      }
      if (p.pendingCompletePurchase)
        await InAppPurchase.instance.completePurchase(p);
    } catch (_) {
      message = 'error'; // redelivered on next start
    }
  }

  /// Idempotent: one receipt grants once.
  bool grant(String productId, String receipt) {
    final product = products.where((p) => p.id == productId).firstOrNull;
    if (product == null || app.data.grantedPurchases.contains(receipt)) {
      return false;
    }
    app.data.grantedPurchases.add(receipt);
    if (product.consumable || !app.data.owned.contains(productId)) {
      app.data.coins += product.coins;
    }
    if (!product.consumable) app.data.owned.add(productId);
    app.save();
    return true;
  }

  @override
  void dispose() {
    _sub?.cancel();
    super.dispose();
  }
}
