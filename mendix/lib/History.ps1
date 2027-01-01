# Geçmiş temizliği. Yedek alınmaz: amaç izleri silmek.
class GecmisOgesi {
    [string]$Ad
    [ValidateSet('Dosya','Icerik','Kayit','Firefox','Komut')][string]$Tur
    [string[]]$Hedefler
    [scriptblock]$Is
}

function New-Gecmis($Ad, $Tur, $Hedefler, [scriptblock]$Is = $null) {
    $g = [GecmisOgesi]::new(); $g.Ad = $Ad; $g.Tur = $Tur; $g.Hedefler = @($Hedefler); $g.Is = $Is
    return $g
}

# Sabit katalog: silinecek yollar yalnızca buradan gelir
function Get-GecmisKatalogu {
    $y = $env:LOCALAPPDATA; $a = $env:APPDATA
    $gecmis = @(); $onbellek = @(); $firefox = @()
    foreach ($p in @(Get-TarayiciProfilleri)) {
        if ($p.Uygulama -eq 'Firefox') {
            $firefox += Join-Path $p.Yol 'places.sqlite'
            $gecmis += Join-Path $p.Yol 'formhistory.sqlite'
            $onbellek += Join-Path $p.Yol.Replace($a, $y) 'cache2'
        } else {
            foreach ($f in 'History', 'History-journal', 'Visited Links', 'Top Sites', 'Shortcuts', 'Network Action Predictor') {
                $gecmis += Join-Path $p.Yol $f
            }
            foreach ($d in 'Cache', 'Code Cache', 'GPUCache') { $onbellek += Join-Path $p.Yol $d }
        }
    }
    $explorer = 'SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer'
    New-Gecmis 'Tarayıcı geçmişi ve indirme listesi' 'Dosya' $gecmis
    New-Gecmis 'Firefox geçmişi (yer imleri kalır)' 'Firefox' $firefox
    New-Gecmis 'Tarayıcı önbelleği' 'Icerik' $onbellek
    New-Gecmis 'Son kullanılan dosyalar ve atlama listeleri' 'Icerik' "$a\Microsoft\Windows\Recent"
    New-Gecmis 'Gezgin, Çalıştır ve arama geçmişi' 'Kayit' @("$explorer\RunMRU", "$explorer\TypedPaths",
        "$explorer\WordWheelQuery", "$explorer\RecentDocs", "$explorer\ComDlg32\OpenSavePidlMRU",
        "$explorer\ComDlg32\LastVisitedPidlMRU")
    New-Gecmis 'PowerShell komut geçmişi' 'Icerik' "$a\Microsoft\Windows\PowerShell\PSReadLine"
    New-Gecmis 'Windows etkinlik zaman çizelgesi' 'Icerik' "$y\ConnectedDevicesPlatform"
    New-Gecmis 'Geçici dosyalar' 'Icerik' @($env:TEMP, "$env:SystemRoot\Temp")
    New-Gecmis 'Pano ve pano geçmişi' 'Komut' @() {
        Add-Type -AssemblyName System.Windows.Forms
        [Windows.Forms.Clipboard]::Clear()
        $null = [Windows.ApplicationModel.DataTransfer.Clipboard, Windows.ApplicationModel.DataTransfer, ContentType = WindowsRuntime]
        $null = [Windows.ApplicationModel.DataTransfer.Clipboard]::ClearHistory()
    }
    New-Gecmis 'Çalıştırılan program izleri (UserAssist)' 'Kayit' "$explorer\UserAssist"
    New-Gecmis 'Prefetch dosyaları' 'Icerik' "$env:SystemRoot\Prefetch"
    New-Gecmis 'Çökme ve hata raporları' 'Icerik' @("$y\CrashDumps", "$env:ProgramData\Microsoft\Windows\WER", "$y\Microsoft\Windows\WER", "$env:SystemRoot\Minidump")
    New-Gecmis 'Küçük resim önbelleği' 'Icerik' "$y\Microsoft\Windows\Explorer"
    New-Gecmis 'Windows Update indirme önbelleği' 'Icerik' "$env:SystemRoot\SoftwareDistribution\Download"
    New-Gecmis 'Windows Güvenliği koruma geçmişi' 'Komut' @() { Clear-DefenderGecmisi }
    New-Gecmis 'İnternet geçici dosyaları' 'Icerik' "$y\Microsoft\Windows\INetCache"
    New-Gecmis 'Güvenilirlik izleyicisi kayıtları' 'Icerik' "$env:ProgramData\Microsoft\RAC"
    New-Gecmis 'Teslim İyileştirme önbelleği' 'Komut' @() { Delete-DeliveryOptimizationCache -Force -ErrorAction Stop }
    New-Gecmis 'Açılan klasör geçmişi (ShellBags)' 'Kayit' @(
        'SOFTWARE\Classes\Local Settings\Software\Microsoft\Windows\Shell\BagMRU',
        'SOFTWARE\Classes\Local Settings\Software\Microsoft\Windows\Shell\Bags')
    New-Gecmis 'DNS önbelleği' 'Komut' @() { Clear-DnsClientCache }
    New-Gecmis 'Geri Dönüşüm Kutusu' 'Komut' @() { Clear-RecycleBin -Force -ErrorAction Stop }
    New-Gecmis 'Windows olay günlükleri' 'Komut' @() {
        foreach ($g in @(& wevtutil.exe el)) { & wevtutil.exe cl $g 2>$null }
    }
}

# Bağlantıların hedefine girmeden siler; kilitli dosya sayılır
function Clear-Klasor([string]$Yol) {
    $atlanan = 0
    foreach ($o in @(Get-ChildItem -LiteralPath $Yol -Force -ErrorAction SilentlyContinue)) {
        try {
            if ($o.PSIsContainer) {
                if (-not ($o.Attributes -band [IO.FileAttributes]::ReparsePoint)) { $atlanan += Clear-Klasor $o.FullName }
                [IO.Directory]::Delete($o.FullName, $false)
            } else { Remove-Item -LiteralPath $o.FullName -Force -ErrorAction Stop }
        } catch { $atlanan++ }
    }
    return $atlanan
}

function Clear-Gecmis([GecmisOgesi[]]$Ogeler) {
    $silinen = 0; $hatalar = @()
    foreach ($g in $Ogeler) {
        try {
            $atlanan = 0
            foreach ($h in @($g.Hedefler | Where-Object { $_ })) {
                if ($g.Tur -eq 'Kayit') {
                    [Microsoft.Win32.Registry]::CurrentUser.DeleteSubKeyTree($h, $false)
                    continue
                }
                if (-not (Test-Path -LiteralPath $h)) { continue }
                switch ($g.Tur) {
                    'Dosya' { try { Remove-Item -LiteralPath $h -Force -ErrorAction Stop } catch { $atlanan++ } }
                    'Icerik' { $atlanan += Clear-Klasor $h }
                    'Firefox' {
                        Initialize-Sqlite
                        [TemizlikSqlite]::Delete($h, [string[]]@(
                            'DELETE FROM moz_historyvisits WHERE ?1 IS NOT NULL',
                            'DELETE FROM moz_inputhistory WHERE ?1 IS NOT NULL',
                            'DELETE FROM moz_places WHERE foreign_count = 0 AND ?1 IS NOT NULL'), [string[]]@('x', 'x', 'x'))
                    }
                }
            }
            if ($g.Tur -eq 'Komut') { & $g.Is }
            $silinen++
            if ($atlanan) { $hatalar += "$($g.Ad): $atlanan öğe kullanımda, atlandı" }
            Write-Gunluk "Geçmiş temizlendi: $($g.Ad)"
        } catch {
            $hatalar += "$($g.Ad): $($_.Exception.Message)"
            Write-Gunluk "Geçmiş temizlenemedi: $($g.Ad) - $($_.Exception.Message)" 'HATA'
        }
    }
    return [pscustomobject]@{ Silinen = $silinen; Hatalar = $hatalar; Yedek = 'Yok (geçmiş yedeklenmez)' }
}

# Defender geçmişi SYSTEM'e ait: önce sahiplik alınır
function Clear-DefenderGecmisi {
    if (-not (Test-Yonetici)) { throw 'Yönetici yetkisi gerekli.' }
    $kokler = @("$env:ProgramData\Microsoft\Windows Defender\Scans\History\Service\DetectionHistory",
        "$env:ProgramData\Microsoft\Windows Defender\Scans\History\Service\Store")
    $kalan = 0
    foreach ($d in $kokler) {
        if (-not (Test-Path -LiteralPath $d)) { continue }
        & takeown.exe /f $d /r /d y 2>&1 | Out-Null
        # Var olan Reddet girdisi /grant ile üzerine yazılmaz; önce sıfırlanır
        & icacls.exe $d /reset /t /c 2>&1 | Out-Null
        & icacls.exe $d /grant '*S-1-5-32-544:(OI)(CI)F' /t /c 2>&1 | Out-Null
        $kalan += Clear-Klasor $d
    }
    foreach ($g in 'Microsoft-Windows-Windows Defender/Operational') {
        & wevtutil.exe cl $g 2>$null
    }
    if ($kalan) { throw "$kalan öğe hâlâ kullanımda; yeniden başlatıp tekrar deneyin." }
}
