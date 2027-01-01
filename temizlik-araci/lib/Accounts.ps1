# Eski e-posta önerileri: tarayıcılar ve programlar
$script:TarayiciSurecleri = 'chrome', 'msedge', 'brave', 'opera', 'vivaldi', 'firefox'
$script:KimlikKoku = 'SOFTWARE\Microsoft\IdentityCRL\UserExtendedProperties'
$script:OfficeKoku = 'SOFTWARE\Microsoft\Office\16.0\Common\Identity\Identities'
$script:HesapCerezAlanlari = 'accounts.google.com', 'login.live.com', 'login.microsoftonline.com'

function Get-TarayiciProfilleri {
    $yerel = $env:LOCALAPPDATA; $gezici = $env:APPDATA
    $kokler = [ordered]@{
        'Chrome' = "$yerel\Google\Chrome\User Data"; 'Edge' = "$yerel\Microsoft\Edge\User Data"
        'Brave' = "$yerel\BraveSoftware\Brave-Browser\User Data"; 'Vivaldi' = "$yerel\Vivaldi\User Data"
        'Opera' = "$gezici\Opera Software\Opera Stable"; 'Firefox' = "$gezici\Mozilla\Firefox\Profiles"
    }
    foreach ($ad in $kokler.Keys) {
        $kok = $kokler[$ad]
        if (-not (Test-Path -LiteralPath $kok)) { continue }
        $dizinler = @(Get-ChildItem -LiteralPath $kok -Directory -ErrorAction SilentlyContinue)
        if ($ad -eq 'Opera') { $dizinler += Get-Item -LiteralPath $kok }
        foreach ($d in $dizinler) { [pscustomobject]@{ Uygulama = $ad; Yol = $d.FullName } }
    }
}

function New-Hesap($Tur, $Uygulama, $Eposta, $Konum, $Tablo, $Anahtar) {
    $h = [HesapBulgusu]::new()
    $h.Tur = $Tur; $h.Uygulama = $Uygulama; $h.Eposta = $Eposta
    $h.Konum = $Konum; $h.Tablo = $Tablo; $h.Anahtar = $Anahtar
    return $h
}

# Tablo beyaz listesi: dosya, tablo, e-posta sütunu, tür
$script:Kaynaklar = @(
    @('Web Data', 'autofill', 'value', 'OtomatikDoldurma'),
    @('Web Data', 'local_addresses_type_tokens', 'value', 'OtomatikDoldurma'),
    @('Web Data', 'address_type_tokens', 'value', 'OtomatikDoldurma'),
    @('Web Data', 'contact_info_type_tokens', 'value', 'OtomatikDoldurma'),
    @('Login Data', 'logins', 'username_value', 'KayitliGiris'),
    @('Login Data For Account', 'logins', 'username_value', 'KayitliGiris'),
    @('formhistory.sqlite', 'moz_formhistory', 'value', 'OtomatikDoldurma')
)

function Find-ProfilHesaplari([string]$Uygulama, [string]$ProfilYolu) {
    foreach ($k in $script:Kaynaklar) {
        $dosya = Join-Path $ProfilYolu $k[0]
        if (-not (Test-Path -LiteralPath $dosya)) { continue }
        try {
            $var = [TemizlikSqlite]::Query($dosya, "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", [string[]]@($k[1]))
            if ($var.Length -eq 0) { continue }
            $satirlar = [TemizlikSqlite]::Query($dosya, "SELECT DISTINCT $($k[2]) FROM $($k[1]) WHERE $($k[2]) LIKE '%_@_%'", $null)
            foreach ($s in $satirlar) {
                if (Test-Eposta $s[0]) { New-Hesap $k[3] $Uygulama $s[0] $dosya $k[1] $s[0] }
            }
        } catch { Write-Gunluk "$Uygulama $($k[0]) okunamadı: $($_.Exception.Message)" 'UYARI' }
    }
    # Hesap seçici (Google/Microsoft giriş sayfası): çerez
    $cerez = Join-Path $ProfilYolu 'Network\Cookies'
    if ($Uygulama -eq 'Firefox') { $cerez = Join-Path $ProfilYolu 'cookies.sqlite' }
    if (Test-Path -LiteralPath $cerez) {
        $tablo = if ($Uygulama -eq 'Firefox') { 'moz_cookies' } else { 'cookies' }
        $sutun = if ($Uygulama -eq 'Firefox') { 'host' } else { 'host_key' }
        foreach ($alan in $script:HesapCerezAlanlari) {
            try {
                $n = [TemizlikSqlite]::Query($cerez, "SELECT COUNT(*) FROM $tablo WHERE $sutun IN (?1, '.' || ?1)", [string[]]@($alan))
                if ([int]$n[0][0] -gt 0) { New-Hesap 'Cerez' $Uygulama "(hesap listesi: $alan)" $cerez $tablo $alan }
            } catch { Write-Gunluk "$Uygulama çerez okunamadı: $($_.Exception.Message)" 'UYARI' }
        }
    }
}

function Find-ProgramHesaplari {
    try {
        Initialize-Kimlik
        foreach ($c in [TemizlikKimlik]::List()) {
            $m = [regex]::Match("$($c[2]) $($c[0])", '[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}')
            if ($m.Success) { New-Hesap 'KimlikBilgisi' 'Windows Kimlik Yöneticisi' $m.Value $c[0] '' $c[1] }
        }
    } catch { Write-Gunluk "Kimlik listesi alınamadı: $($_.Exception.Message)" 'UYARI' }
    foreach ($kok in $script:KimlikKoku, $script:OfficeKoku) {
        try {
            $ana = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey($kok)
            if ($null -eq $ana) { continue }
            foreach ($ad in $ana.GetSubKeyNames()) {
                if ($kok -eq $script:KimlikKoku) { $eposta = $ad; $uyg = 'Windows / Microsoft uygulamaları' }
                else { $eposta = [string]$ana.OpenSubKey($ad).GetValue('EmailAddress'); $uyg = 'Office' }
                if (Test-Eposta $eposta) { New-Hesap 'WindowsHesabi' $uyg $eposta $kok '' $ad }
            }
        } catch { Write-Gunluk "Hesap anahtarı okunamadı: $($_.Exception.Message)" 'UYARI' }
    }
}

function Find-EskiHesap {
    Initialize-Sqlite
    foreach ($p in Get-TarayiciProfilleri) { Find-ProfilHesaplari $p.Uygulama $p.Yol }
    Find-ProgramHesaplari
}

function Get-AcikTarayici { @(Get-Process -Name $script:TarayiciSurecleri -ErrorAction SilentlyContinue) }

function Get-SilmeSorgusu([HesapBulgusu]$H) {
    if ($H.Tur -eq 'Cerez') {
        if ($script:HesapCerezAlanlari -notcontains $H.Anahtar) { throw 'İzin verilmeyen alan' }
        $sutun = if ($H.Tablo -eq 'moz_cookies') { 'host' } elseif ($H.Tablo -eq 'cookies') { 'host_key' } else { throw 'İzin verilmeyen tablo' }
        return "DELETE FROM $($H.Tablo) WHERE $sutun IN (?1, '.' || ?1)"
    }
    $k = $script:Kaynaklar | Where-Object { $_[1] -eq $H.Tablo -and (Split-Path $H.Konum -Leaf) -eq $_[0] } | Select-Object -First 1
    if (-not $k) { throw 'İzin verilmeyen tablo' }
    return "DELETE FROM $($k[1]) WHERE $($k[2]) = ?1"
}

function Remove-EskiHesap([HesapBulgusu[]]$Hesaplar) {
    $klasor = New-YedekKlasoru
    $silinen = 0; $hatalar = @(); $no = 0
    $dosyali = @($Hesaplar | Where-Object { $_.Tur -in 'OtomatikDoldurma', 'KayitliGiris', 'Cerez' })
    foreach ($grup in ($dosyali | Group-Object Konum)) {
        try {
            $no++
            foreach ($ek in '', '-wal', '-journal') {
                if (Test-Path -LiteralPath ($grup.Name + $ek)) {
                    Copy-Item -LiteralPath ($grup.Name + $ek) -Destination (Join-Path $klasor "db-$no.sqlite$ek")
                }
            }
            Add-Content -LiteralPath (Join-Path $klasor 'dizin.txt') -Value "db-$no.sqlite = $($grup.Name)" -Encoding UTF8
            $sqls = [string[]]@($grup.Group | ForEach-Object { Get-SilmeSorgusu $_ })
            $degerler = [string[]]@($grup.Group | ForEach-Object { $_.Anahtar })
            [TemizlikSqlite]::Delete($grup.Name, $sqls, $degerler)
            $silinen += $grup.Count
            Write-Gunluk "Temizlendi: $($grup.Name) ($($grup.Count))"
        } catch {
            $hatalar += "$($grup.Name) : $($_.Exception.Message)"
            Write-Gunluk "Temizlenemedi: $($grup.Name) - $($_.Exception.Message)" 'HATA'
        }
    }
    foreach ($h in $Hesaplar | Where-Object { $_.Tur -in 'KimlikBilgisi', 'WindowsHesabi' }) {
        try {
            if ($h.Tur -eq 'KimlikBilgisi') {
                Initialize-Kimlik
                [TemizlikKimlik]::Delete($h.Konum, [int]$h.Anahtar)
            } else {
                if (@($script:KimlikKoku, $script:OfficeKoku) -notcontains $h.Konum -or $h.Anahtar -match '^$|\\') { throw 'İzin verilmeyen anahtar' }
                $no++
                & reg.exe export "HKCU\$($h.Konum)\$($h.Anahtar)" (Join-Path $klasor "hesap-$no.reg") /y | Out-Null
                if ($LASTEXITCODE -ne 0) { throw 'Yedek alınamadı' }
                [Microsoft.Win32.Registry]::CurrentUser.DeleteSubKeyTree("$($h.Konum)\$($h.Anahtar)", $true)
            }
            $silinen++
            Write-Gunluk "Hesap kaldırıldı: $($h.Uygulama)"
        } catch {
            $hatalar += "$($h.Uygulama) : $($_.Exception.Message)"
            Write-Gunluk "Hesap kaldırılamadı: $($_.Exception.Message)" 'HATA'
        }
    }
    return [pscustomobject]@{ Silinen = $silinen; Hatalar = $hatalar; Yedek = $klasor }
}
