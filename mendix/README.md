# Mendix (Windows 10/11)

Çalıştırma: `Baslat.bat` çift tıkla.

- Silinmiş Programlar: her şeyi tarar; program ve oyun izlerini siler.
- Tam Temizlik: programı kaldırır, oturum dahil izleri siler.
- Kayıt Defteri: sahipsiz kayıtları bulur, siler.
- Eski E-postalar: tarayıcı ve program önerilerini kaldırır.
- Kalıntı Dosyalar: silinmiş program klasörlerini bulur.
- Geçmişi Temizle: tarayıcı ve Windows geçmişini siler.
- Microsoft önerilerini sıfırla: tüm Microsoft oturumlarını kapatır.
- Diğer Alanlar: bozuk kısayol, görev, hizmet, güvenlik duvarı, PATH.
- Edge Kaldır: Edge'i siler, WebView2 kalır.

Yedekler ve günlük: `%LOCALAPPDATA%\Mendix`

Sınırlar:
- Oyun izleri: Windows Oyun Gezgini (GameUX), uyumluluk önbelleği, Steam ekran görüntüleri dahil edilir.
- Silinmiş Steam oyununun adı kalmadıysa `userdata` eşleşmez.
- Kalıntı listesi tahmindir; taşınabilir programlar görünebilir.
- Son 30 günde değişen klasörler listelenmez.
- `SOFTWARE\<üretici>` artıkları taranmaz.
- Tarayıcı eşitlemesi açıksa adresler geri gelebilir.
- Firefox kayıtlı parolaları şifreli, silinmez.
- Bazı Windows sürümleri Edge kaldırmayı engeller.
- Yedeklerde eski adresler durur; işiniz bitince silin.

Test: `pwsh tests/Test.ps1`
