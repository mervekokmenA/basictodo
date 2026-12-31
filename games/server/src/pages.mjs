// Privacy policy, terms and support pages that both stores require.
const APPS = 'Çay Ocağı, Coffee Cart, Basket Bistro';
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const TEXT = {
  privacy: ['Gizlilik Politikası / Privacy Policy', [
    `Kapsam: ${APPS}.`,
    'Oyun ilerlemesi yalnızca cihazınızda saklanır. Hesap, reklam, analiz veya takip yoktur.',
    'Satın alma yapıldığında doğrulama için şu bilgiler sunucumuza gönderilir: mağaza işlem kimliği, ürün kimliği, uygulama kimliği ve rastgele bir kurulum kimliği. İşlem kimliği yalnızca özet (hash) olarak, tekrar kullanımı önlemek için saklanır. Ödeme bilgileri Apple veya Google tarafından işlenir; bize ulaşmaz.',
    'Sunucu, kötüye kullanımı önlemek için IP adresini kısa süre bellekte tutar. Veriler satılmaz. Silme ve erişim talepleri için (KVKK, GDPR, CCPA) bize yazın.',
    'Uygulama verisini Ayarlar > Verilerimi sil ile veya uygulamayı kaldırarak silebilirsiniz.',
    'Game progress stays on your device. No account, ads, analytics or tracking. When you buy something we receive the store transaction id, product id, app id and a random install id to verify the purchase; the transaction id is kept only as a hash to prevent reuse. Apple or Google handle payment details; we never receive them. IP addresses are held briefly in memory for abuse protection. We do not sell data. Contact us for access or deletion requests. You can erase app data in Settings > Delete my data.',
  ]],
  terms: ['Kullanım Koşulları / Terms of Use', [
    'Oyun içi altın ve temalar yalnızca oyun içinde kullanılır; gerçek paraya çevrilemez ve devredilemez.',
    'Ödemeler ve iadeler Apple App Store veya Google Play kurallarına göre yapılır. Cihazdaki ilerleme silinirse harcanabilir ürünler (altın) geri yüklenemez; kalıcı ürünler geri yüklenebilir.',
    'In-game coins and themes have no cash value and cannot be transferred. Payments and refunds follow Apple App Store or Google Play rules. Consumables (coins) cannot be restored once app data is deleted; permanent items can be restored.',
    'On iOS, Apple’s standard Licensed Application End User License Agreement also applies.',
  ]],
  support: ['Destek / Support', [
    'Satın alma görünmüyorsa: internete bağlanın, Mağaza > Satın alımları geri yükle.',
    'Missing purchase: go online, then Shop > Restore purchases.',
  ]],
};

export function page(name, { supportEmail, publisher }) {
  if (!Object.hasOwn(TEXT, name)) return null;
  const [title, paragraphs] = TEXT[name];
  const contact = supportEmail ? `<p>İletişim / Contact: <a href="mailto:${esc(supportEmail)}">${esc(supportEmail)}</a></p>` : '';
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<body style="font:16px/1.6 system-ui;max-width:40em;margin:2em auto;padding:0 1em"><h1>${title}</h1>${publisher ? `<p>${esc(publisher)}</p>` : ''}${paragraphs.map((p) => `<p>${p}</p>`).join('')}${contact}<p>Son güncelleme / Last updated: 2027-01-01</p>`;
}
