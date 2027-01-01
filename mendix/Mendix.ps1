# Mendix - arayüz
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()

function Show-Mesaj([string]$Metin, [string]$Simge = 'Information') {
    [void][Windows.Forms.MessageBox]::Show($Metin, 'Mendix', 'OK', $Simge)
}
function Confirm-Islem([string]$Metin) {
    return ([Windows.Forms.MessageBox]::Show($Metin, 'Onay', 'YesNo', 'Warning', 'Button2') -eq 'Yes')
}

try {
    foreach ($m in 'Core', 'Registry', 'Native', 'Accounts', 'Edge', 'Files', 'Traces', 'History', 'MsAccounts', 'Games', 'Other', 'Launchers') { . (Join-Path $PSScriptRoot "lib\$m.ps1") }
    if (-not (Test-Yonetici)) { Show-Mesaj 'Baslat.bat ile çalıştırın (yönetici).' 'Error'; exit 1 }
} catch { Show-Mesaj "Açılamadı: $($_.Exception.Message)" 'Error'; exit 1 }

# Hata yakalayan olay sarmalayıcı
function Invoke-Guvenli([scriptblock]$Is) {
    try { $form.Cursor = 'WaitCursor'; & $Is }
    catch { Write-Gunluk $_.Exception.Message 'HATA'; Show-Mesaj "Hata: $($_.Exception.Message)" 'Error' }
    finally { $form.Cursor = 'Default' }
}

# Açık tarayıcı veritabanlarını kilitler
function Close-Tarayici {
    $acik = @(Get-AcikTarayici)
    if ($acik.Count -eq 0) { return $true }
    if (-not (Confirm-Islem 'Açık tarayıcılar kapatılsın mı?')) { return $false }
    $acik | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    return $true
}

function Add-Dugme($Panel, [string]$Metin, [scriptblock]$Is) {
    $d = New-Object Windows.Forms.Button
    $d.Text = $Metin; $d.AutoSize = $true; $d.Add_Click($Is)
    $Panel.Controls.Add($d)
}

function New-Sekme([string]$Baslik) {
    $s = New-Object Windows.Forms.TabPage $Baslik
    $liste = New-Object Windows.Forms.ListView
    $liste.View = 'Details'; $liste.CheckBoxes = $true; $liste.FullRowSelect = $true; $liste.Dock = 'Fill'
    $panel = New-Object Windows.Forms.FlowLayoutPanel
    $panel.Dock = 'Bottom'; $panel.Height = 40
    $s.Controls.Add($liste); $s.Controls.Add($panel)
    $sekmeler.TabPages.Add($s)
    return @{ Liste = $liste; Panel = $panel }
}

function Add-Satir($Liste, $Nesne, [string[]]$Hucreler) {
    $i = New-Object Windows.Forms.ListViewItem $Hucreler[0]
    foreach ($h in @($Hucreler | Select-Object -Skip 1)) { [void]$i.SubItems.Add($h) }
    $i.Tag = $Nesne
    [void]$Liste.Items.Add($i)
}

# Satırlar tek tek çizilmez
function Update-Liste($Liste, [scriptblock]$Is) {
    $Liste.BeginUpdate()
    try { & $Is } finally { $Liste.EndUpdate() }
}

function Show-Sonuc($S) {
    $m = "Silinen: $($S.Silinen)`nYedek: $($S.Yedek)"
    if ($S.Hatalar.Count) { $m += "`n`nHatalar:`n" + (($S.Hatalar | Select-Object -First 10) -join "`n") }
    Show-Mesaj $m
}

$form = New-Object Windows.Forms.Form
$form.Text = 'Mendix'; $form.Size = '1000,640'; $form.StartPosition = 'CenterScreen'
$sekmeler = New-Object Windows.Forms.TabControl
$sekmeler.Dock = 'Fill'; $form.Controls.Add($sekmeler)

# Tam temizlik
$tam = New-Sekme 'Tam Temizlik'
foreach ($c in @(@('Tür', 120), @('Konum', 620), @('Ayrıntı', 180))) { [void]$tam.Liste.Columns.Add($c[0], $c[1]) }
$kutu = New-Object Windows.Forms.ComboBox
$kutu.Width = 280
Invoke-Command { try { foreach ($ad in @(Get-KuruluProgramlar | ForEach-Object { $_.DisplayName } | Sort-Object -Unique)) { [void]$kutu.Items.Add($ad) } }
    catch { Write-Gunluk $_.Exception.Message 'UYARI' } }
$tam.Panel.Controls.Add($kutu)
$script:SonTerim = ''

# Programa ait açık süreçler dosyaları kilitler
function Close-Program([string]$Terim) {
    $acik = @(Get-Process | Where-Object { $_.Id -ne $PID -and (Test-IzAdi $_.ProcessName $Terim) })
    if ($acik.Count -eq 0) { return $true }
    if (-not (Confirm-Islem "Açık program kapatılsın mı?`n$(($acik.ProcessName | Select-Object -Unique) -join ', ')")) { return $false }
    $acik | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    return $true
}
$tamTara = {
    Invoke-Guvenli {
        $tam.Liste.Items.Clear()
        $script:SonTerim = $kutu.Text.Trim()
        if (-not (Test-Terim $script:SonTerim)) { Show-Mesaj 'Program adı yazın (ör. Claude).'; return }
        if (-not (Close-Program $script:SonTerim) -or -not (Close-Tarayici)) { return }
        Update-Liste $tam.Liste {
        foreach ($i in @(Find-ProgramIzi $script:SonTerim)) { Add-Satir $tam.Liste $i @($i.Tur, $i.Yol, $i.Ek) }
        }
        Update-Liste $tam.Liste { foreach ($s in $tam.Liste.Items) { $s.Checked = $true } }
        if ($tam.Liste.Items.Count -eq 0) { Show-Mesaj 'İz bulunamadı.' }
    }
}
Add-Dugme $tam.Panel '1) Programı kaldır' {
    Invoke-Guvenli {
        Uninstall-Program $kutu.Text.Trim() { param($m) Confirm-Islem $m }
        & $tamTara
    }
}
Add-Dugme $tam.Panel '2) İzleri tara' $tamTara
Add-Dugme $tam.Panel '3) İşaretlileri kalıcı sil' {
    Invoke-Guvenli {
        $secili = @($tam.Liste.CheckedItems | ForEach-Object { $_.Tag })
        if (-not $secili.Count) { return }
        if (-not (Confirm-Islem "$($secili.Count) öğe kalıcı silinsin mi?`nOturum ve ayarlar gider.")) { return }
        if (-not (Close-Program $script:SonTerim) -or -not (Close-Tarayici)) { return }
        # Silinecek klasörlerden çalışan süreçleri kapat
        foreach ($k in @($secili | Where-Object { $_.Tur -eq 'Klasor' })) {
            Get-Process | Where-Object { $_.Id -ne $PID -and $_.Path -and $_.Path.StartsWith("$($k.Yol)\", 'OrdinalIgnoreCase') } |
                Stop-Process -Force -ErrorAction SilentlyContinue
        }
        Show-Sonuc (Remove-ProgramIzi $secili $script:SonTerim)
        $tam.Liste.Items.Clear()
    }
}

# Oyunlar ve hayalet kayıtlar
$oyun = New-Sekme 'Silinmiş Programlar'
foreach ($c in @(@('Ad', 420), @('Yayıncı', 260), @('Durum', 160))) { [void]$oyun.Liste.Columns.Add($c[0], $c[1]) }
Add-Dugme $oyun.Panel 'Her şeyi tara' {
    Invoke-Guvenli {
        $oyun.Liste.Items.Clear()
        Update-Liste $oyun.Liste {
        foreach ($p in @(Get-OyunVeHayalet)) {
            Add-Satir $oyun.Liste $p @($p.Ad, $p.Yayinci, $p.Durum)
            if ($p.Durum -eq 'Silinmiş') { $oyun.Liste.Items[$oyun.Liste.Items.Count - 1].Checked = $true }
        }
        }
        & $kayitTara
        & $dosyaTara
        & $digerTara
        Show-Mesaj ("Silinmiş/şüpheli program: $($oyun.Liste.Items.Count)`n" +
            "Sahipsiz kayıt: $($kayit.Liste.Items.Count)`nKalıntı klasör: $($dosya.Liste.Items.Count)`n" +
            "Diğer alanlar: $($diger.Liste.Items.Count)`n`nHer sekmeyi kontrol edip silin.")
    }
}
Add-Dugme $oyun.Panel 'Seçilenlerin izlerini tara' {
    Invoke-Guvenli {
        $secili = @($oyun.Liste.CheckedItems | ForEach-Object { $_.Tag })
        if (-not $secili.Count -or -not (Close-Tarayici)) { return }
        $tam.Liste.Items.Clear()
        $kutu.Text = ''; $script:SonTerim = ''
        $gorulen = @{}
        $script:Onbellek = @{}
        try { foreach ($p in $secili) {
            if (-not (Test-Terim $p.Ad)) { continue }
            foreach ($i in @(Find-ProgramIzi $p.Ad)) {
                $anahtar = "$($i.Tur)|$($i.Yol)|$($i.Ek)"
                if (-not $gorulen.ContainsKey($anahtar)) { $gorulen[$anahtar] = $true; Add-Satir $tam.Liste $i @($i.Tur, $i.Yol, $i.Ek) }
            }
        } } finally { $script:Onbellek = $null }
        Update-Liste $tam.Liste { foreach ($s in $tam.Liste.Items) { $s.Checked = $true } }
        $sekmeler.SelectedTab = $tam.Liste.Parent
    }
}

# 1) Kayıt defteri
$kayit = New-Sekme 'Kayıt Defteri'
foreach ($c in @(@('Kayıt', 230), @('Anahtar', 420), @('Eksik dosya', 300))) { [void]$kayit.Liste.Columns.Add($c[0], $c[1]) }
$kayitTara = {
    Invoke-Guvenli {
        $kayit.Liste.Items.Clear()
        Update-Liste $kayit.Liste {
        foreach ($b in @(Find-SahipsizKayit)) {
            Add-Satir $kayit.Liste $b @($b.Kaynak, "$($b.Kovan)\$($b.AltAnahtar) $($b.DegerAdi)", ($b.EksikYollar -join '; '))
        }
        }
        if ($kayit.Liste.Items.Count -eq 0) { Show-Mesaj 'Sahipsiz kayıt yok.' }
    }
}
Add-Dugme $kayit.Panel 'Tara' $kayitTara
Add-Dugme $kayit.Panel 'Tümünü seç' { Update-Liste $kayit.Liste { foreach ($i in $kayit.Liste.Items) { $i.Checked = $true } } }
Add-Dugme $kayit.Panel 'Seçilenleri sil' {
    Invoke-Guvenli {
        $secili = @($kayit.Liste.CheckedItems | ForEach-Object { $_.Tag })
        if ($secili.Count -and (Confirm-Islem "$($secili.Count) kayıt silinsin mi?")) {
            Show-Sonuc (Remove-SahipsizKayit $secili)
            & $kayitTara
        }
    }
}

# 2) Eski e-postalar
$hesap = New-Sekme 'Eski E-postalar'
foreach ($c in @(@('E-posta', 280), @('Uygulama', 220), @('Tür', 140), @('Konum', 330))) { [void]$hesap.Liste.Columns.Add($c[0], $c[1]) }
$hesapTara = {
    Invoke-Guvenli {
        $hesap.Liste.Items.Clear()
        if (-not (Close-Tarayici)) { return }
        Update-Liste $hesap.Liste {
        foreach ($h in @(Find-EskiHesap)) { Add-Satir $hesap.Liste $h @($h.Eposta, $h.Uygulama, $h.Tur, $h.Konum) }
        }
        if ($hesap.Liste.Items.Count -eq 0) { Show-Mesaj 'E-posta bulunamadı.' }
    }
}
Add-Dugme $hesap.Panel 'Tara' $hesapTara
Add-Dugme $hesap.Panel 'Seçili adresin tümünü işaretle' {
    $adresler = @($hesap.Liste.SelectedItems | ForEach-Object { $_.Tag.Eposta })
    foreach ($i in $hesap.Liste.Items) { if ($adresler -contains $i.Tag.Eposta) { $i.Checked = $true } }
}
Add-Dugme $hesap.Panel 'İşaretlileri kaldır' {
    Invoke-Guvenli {
        $secili = @($hesap.Liste.CheckedItems | ForEach-Object { $_.Tag })
        if (-not $secili.Count) { return }
        $uyari = "$($secili.Count) öğe silinsin mi?`nKayıtlı girişlerde parola da silinir.`nKimlik Yöneticisi kayıtları yedeklenmez.`nÇerez silme oturumları kapatır."
        if (-not (Confirm-Islem $uyari)) { return }
        if (-not (Close-Tarayici)) { return }
        Show-Sonuc (Remove-EskiHesap $secili)
        & $hesapTara
    }
}

Add-Dugme $hesap.Panel 'Microsoft önerilerini sıfırla' {
    Invoke-Guvenli {
        if (-not (Confirm-Islem "Tüm Microsoft uygulamalarından çıkış yapılır.`nOffice, Teams, OneDrive, Edge kapatılır.`nDevam edilsin mi?")) { return }
        Show-Sonuc (Reset-MsHesaplari)
        Show-Mesaj "Kalan hesapları açılan ayar sayfasından kaldırın.`nSonra bilgisayarı yeniden başlatın."
        Start-Process 'ms-settings:emailandaccounts'
    }
}

# 3) Kalıntı dosyalar
$dosya = New-Sekme 'Kalıntı Dosyalar'
foreach ($c in @(@('Klasör', 560), @('Boyut (MB)', 100), @('Son değişim', 120), @('Program dosyası', 120))) {
    [void]$dosya.Liste.Columns.Add($c[0], $c[1])
}
$dosyaTara = {
    Invoke-Guvenli {
        $dosya.Liste.Items.Clear()
        Update-Liste $dosya.Liste {
        foreach ($k in @(Find-KalintiKlasor)) {
            $exe = if ($k.ExeVar) { 'Var' } else { 'Yok' }
            Add-Satir $dosya.Liste $k @($k.Yol, "$($k.BoyutMB)", $k.SonDegisim.ToString('dd.MM.yyyy'), $exe)
        }
        }
        if ($dosya.Liste.Items.Count -eq 0) { Show-Mesaj 'Kalıntı klasör yok.' }
    }
}
function Remove-Secili([switch]$Kalici) {
    Invoke-Guvenli {
        $secili = @($dosya.Liste.CheckedItems | ForEach-Object { $_.Tag })
        if (-not $secili.Count) { return }
        $soru = if ($Kalici) { 'KALICI silinsin mi? Geri alınamaz.' } else { "Geri Dönüşüm'e gönderilsin mi?" }
        if (Confirm-Islem "$($secili.Count) klasör. $soru") {
            Show-Sonuc (Remove-KalintiKlasor $secili -Kalici:$Kalici)
            & $dosyaTara
        }
    }
}
Add-Dugme $dosya.Panel 'Tara' $dosyaTara
Add-Dugme $dosya.Panel "Geri Dönüşüm'e gönder" { Remove-Secili }
Add-Dugme $dosya.Panel 'Kalıcı sil' { Remove-Secili -Kalici }

# Geçmişi temizle
$gecmis = New-Sekme 'Geçmişi Temizle'
[void]$gecmis.Liste.Columns.Add('Geçmiş türü', 600)
Invoke-Command { try { foreach ($g in @(Get-GecmisKatalogu)) { Add-Satir $gecmis.Liste $g @($g.Ad) } }
    catch { Write-Gunluk $_.Exception.Message 'HATA' } }
Add-Dugme $gecmis.Panel 'Tümünü seç' { Update-Liste $gecmis.Liste { foreach ($i in $gecmis.Liste.Items) { $i.Checked = $true } } }
Add-Dugme $gecmis.Panel 'Seçilenleri temizle' {
    Invoke-Guvenli {
        $secili = @($gecmis.Liste.CheckedItems | ForEach-Object { $_.Tag })
        if (-not $secili.Count) { return }
        if (-not (Confirm-Islem "$($secili.Count) tür geçmiş silinsin mi?`nGeri alınamaz.")) { return }
        if (-not (Close-Tarayici)) { return }
        Show-Sonuc (Clear-Gecmis $secili)
    }
}

# Gözden kaçan alanlar
$diger = New-Sekme 'Diğer Alanlar'
foreach ($c in @(@('Tür', 130), @('Ad', 420), @('Eksik hedef', 400))) { [void]$diger.Liste.Columns.Add($c[0], $c[1]) }
$digerTara = {
    Invoke-Guvenli {
        $diger.Liste.Items.Clear()
        Update-Liste $diger.Liste {
        foreach ($b in @(Find-Diger)) { Add-Satir $diger.Liste $b @($b.Tur, $b.Ad, $b.Hedef) }
        }
    }
}
Add-Dugme $diger.Panel 'Tara' $digerTara
Add-Dugme $diger.Panel 'Tümünü seç' { Update-Liste $diger.Liste { foreach ($i in $diger.Liste.Items) { $i.Checked = $true } } }
Add-Dugme $diger.Panel 'Seçilenleri sil' {
    Invoke-Guvenli {
        $secili = @($diger.Liste.CheckedItems | ForEach-Object { $_.Tag })
        if ($secili.Count -and (Confirm-Islem "$($secili.Count) öğe silinsin mi?")) {
            Show-Sonuc (Remove-Diger $secili)
            & $digerTara
        }
    }
}

# 4) Edge
$edge = New-Object Windows.Forms.TabPage 'Edge Kaldır'
$edgePanel = New-Object Windows.Forms.FlowLayoutPanel
$edgePanel.Dock = 'Fill'; $edge.Controls.Add($edgePanel); $sekmeler.TabPages.Add($edge)
Add-Dugme $edgePanel "Microsoft Edge'i kaldır" {
    Invoke-Guvenli {
        if (Confirm-Islem 'Edge kaldırılsın mı?') { Show-Mesaj (Remove-Edge) }
    }
}

try { [void]$form.ShowDialog() }
catch { Write-Gunluk $_.Exception.Message 'HATA'; Show-Mesaj "Hata: $($_.Exception.Message)" 'Error'; exit 1 }
