# Tam temizlik: bir programın tüm izleri (oturum, ayar, kimlik, çerez)
class IzBulgusu {
    [ValidateSet('Klasor','Dosya','KayitAnahtari','KayitDegeri','Kimlik','Cerez','Oyun')][string]$Tur
    [string]$Yol
    [string]$Ek
    [string]$Terim
}

$script:YasakTerimler = @('microsoft', 'windows', 'system', 'software', 'program', 'programs', 'common', 'classes',
    'policies', 'user', 'users', 'data', 'local', 'temp', 'mendix', 'desktop', 'intel', 'nvidia')

function Test-Terim([string]$Terim) {
    $t = ConvertTo-SadeAd $Terim
    return ($t.Length -ge 3 -and $script:YasakTerimler -notcontains $t -and $script:KorunanAdlar -notcontains $t)
}

function Test-IzAdi([string]$Ad, [string]$Terim) {
    $s = ConvertTo-SadeAd $Ad; $t = ConvertTo-SadeAd $Terim
    if ($script:KorunanAdlar -contains $s) { return $false }
    if ($t.Length -lt 4) { return $s -eq $t }
    return ($s.StartsWith($t) -or $s.EndsWith($t))
}

function New-Iz($Tur, $Yol, $Ek = '') {
    $i = [IzBulgusu]::new(); $i.Tur = $Tur; $i.Yol = $Yol; $i.Ek = $Ek
    return $i
}

# Derin: üretici klasörünün bir alt seviyesi de taranır
function Get-IzKokleri {
    $y = $env:LOCALAPPDATA; $u = $env:USERPROFILE
    $derin = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramData, $y, $env:APPDATA, "$u\AppData\LocalLow",
        "$env:ProgramData\Microsoft\Windows\Start Menu\Programs", "$env:APPDATA\Microsoft\Windows\Start Menu\Programs")
    $sig = @("$y\Programs", "$y\Packages", $env:TEMP, $u, "$env:PUBLIC\Desktop", [Environment]::GetFolderPath('Desktop'))
    foreach ($k in $derin) { if ($k) { @{ Yol = $k; Derin = $true } } }
    foreach ($k in $sig) { if ($k) { @{ Yol = $k; Derin = $false } } }
}

function Find-DosyaIzi([string]$Terim, $Kokler = @(Get-IzKokleri)) {
    foreach ($kok in $Kokler) {
        if (-not (Test-Path -LiteralPath $kok.Yol)) { continue }
        foreach ($o in @(Get-Onbellekli "tum|$($kok.Yol)" { Get-ChildItem -LiteralPath $kok.Yol -Force -ErrorAction SilentlyContinue })) {
            if (Test-IzAdi $o.Name $Terim) {
                New-Iz $(if ($o.PSIsContainer) { 'Klasor' } else { 'Dosya' }) $o.FullName
            }
            elseif ($kok.Derin -and $o.PSIsContainer -and $script:KorunanAdlar -notcontains (ConvertTo-SadeAd $o.Name) -and
                -not ($o.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                foreach ($a in @(Get-Onbellekli "dizin|$($o.FullName)" { Get-ChildItem -LiteralPath $o.FullName -Directory -Force -ErrorAction SilentlyContinue })) {
                    if (Test-IzAdi $a.Name $Terim) { New-Iz 'Klasor' $a.FullName }
                }
            }
        }
    }
}

function Find-KayitIzi([string]$Terim) {
    $atla = 'Microsoft', 'Classes', 'WOW6432Node', 'Policies', 'Windows'
    foreach ($kovan in 'HKCU', 'HKLM') {
        $taban = Open-Kovan $kovan
        try {
            foreach ($kok in 'SOFTWARE', 'SOFTWARE\WOW6432Node', 'SOFTWARE\Classes', $script:KaldirKok, $script:KaldirKok32) {
                $ana = $taban.OpenSubKey($kok)
                if ($null -eq $ana) { continue }
                foreach ($ad in $ana.GetSubKeyNames()) {
                    try {
                        $eslesti = Test-IzAdi $ad $Terim
                        if ($kok -like '*\Uninstall') {
                            $eslesti = $eslesti -or (Test-IzAdi ([string]$ana.OpenSubKey($ad).GetValue('DisplayName')) $Terim)
                        }
                        if ($eslesti) { New-Iz 'KayitAnahtari' "$kovan\$kok\$ad"; continue }
                        if ($kok -in 'SOFTWARE', 'SOFTWARE\WOW6432Node' -and $atla -notcontains $ad) {
                            foreach ($alt in $ana.OpenSubKey($ad).GetSubKeyNames()) {
                                if (Test-IzAdi $alt $Terim) { New-Iz 'KayitAnahtari' "$kovan\$kok\$ad\$alt" }
                            }
                        }
                    } catch { Write-Gunluk "Okunamadı: $kovan\$kok\$ad - $($_.Exception.Message)" 'UYARI' }
                }
            }
            foreach ($kok in $script:RunKok, $script:RunOnceKok) {
                $ana = $taban.OpenSubKey($kok)
                if ($null -eq $ana) { continue }
                foreach ($ad in $ana.GetValueNames()) {
                    if (Test-IzAdi $ad $Terim) { New-Iz 'KayitDegeri' "$kovan\$kok" $ad }
                }
            }
        } finally { $taban.Close() }
    }
}

# claude -> claude.ai, .claude.com
function Test-CerezAlani([string]$Alan, [string]$Terim) {
    $t = [regex]::Escape((ConvertTo-SadeAd $Terim))
    return [bool]($Alan -match "(^|\.)$t\.(com|ai|net|org|io|app|dev)$")
}

function Find-OturumIzi([string]$Terim) {
    Initialize-Kimlik; Initialize-Sqlite
    $t = ConvertTo-SadeAd $Terim
    try {
        foreach ($c in @(Get-Onbellekli 'kimlik' { [TemizlikKimlik]::List() | ForEach-Object { ,$_ } })) {
            if ($t.Length -ge 4 -and (ConvertTo-SadeAd $c[0]).Contains($t)) { New-Iz 'Kimlik' $c[0] $c[1] }
        }
    } catch { Write-Gunluk "Kimlik listesi alınamadı: $($_.Exception.Message)" 'UYARI' }
    foreach ($p in @(Get-Onbellekli 'profil' { Get-TarayiciProfilleri })) {
        $ff = $p.Uygulama -eq 'Firefox'
        $db = Join-Path $p.Yol $(if ($ff) { 'cookies.sqlite' } else { 'Network\Cookies' })
        if (-not (Test-Path -LiteralPath $db)) { continue }
        $sorgu = if ($ff) { 'SELECT DISTINCT host FROM moz_cookies' } else { 'SELECT DISTINCT host_key FROM cookies' }
        try {
            foreach ($s in @(Get-Onbellekli "cerez|$db" { [TemizlikSqlite]::Query($db, $sorgu, $null) | ForEach-Object { ,$_ } })) {
                if (Test-CerezAlani $s[0] $Terim) { New-Iz 'Cerez' $db $s[0] }
            }
        } catch { Write-Gunluk "Çerez okunamadı: $db - $($_.Exception.Message)" 'UYARI' }
    }
}

function Find-ProgramIzi([string]$Terim) {
    if (-not (Test-Terim $Terim)) { throw 'Ad çok kısa veya korumalı.' }
    $izler = @(
        Find-DosyaIzi $Terim (@(Get-IzKokleri) + @(Get-OyunKokleri) + @(Get-DiskKokleri))
        Find-SteamIzi $Terim
        Find-EpicIzi $Terim
        Find-OyunKaydi $Terim
        Find-KayitIzi $Terim
        Find-OturumIzi $Terim)
    $gorulen = @{}
    foreach ($i in $izler) {
        $anahtar = "$($i.Tur)|$($i.Yol)|$($i.Ek)"
        if (-not $gorulen.ContainsKey($anahtar)) { $gorulen[$anahtar] = $true; $i.Terim = $Terim; $i }
    }
}

# Güvenlik: silmeden önce eşleşme yeniden doğrulanır
function Test-IzIzni([IzBulgusu]$Iz, [string]$Terim, $Kokler) {
    if (-not (Test-Terim $Terim) -or $Iz.Yol -match '\.\.[\\/]') { return $false }
    switch ($Iz.Tur) {
        'Oyun' { return ($Iz.Yol -match $script:SteamIzDeseni -or $Iz.Yol -match $script:EpicIzDeseni) -and (Test-IzAdi $Iz.Ek $Terim) }
        'Cerez' { return Test-CerezAlani $Iz.Ek $Terim }
        'Kimlik' { return (ConvertTo-SadeAd $Iz.Yol).Contains((ConvertTo-SadeAd $Terim)) }
        'KayitDegeri' { 
            $alt = $Iz.Yol -replace '^HK(CU|LM)\\', ''
            if ($alt -in $script:RunKok, $script:RunOnceKok) { return Test-IzAdi $Iz.Ek $Terim }
            return ($alt -in $script:MuiKok, $script:UyumKok) -and (Test-YolParcasi $Iz.Ek $Terim)
        }
        'KayitAnahtari' {
            if ($Iz.Yol -match '^HKCU\\System\\GameConfigStore\\Children\\[^\\]+$') { return Test-YolParcasi $Iz.Ek $Terim }
            if ($Iz.Yol -match "^HKCU\\$([regex]::Escape($script:GameUxKok))\\[^\\]+`$") { return Test-IzAdi $Iz.Ek $Terim }
            return $Iz.Yol -match '^HK(CU|LM)\\SOFTWARE\\.+' -and ($Iz.Yol -match '\\Uninstall\\[^\\]+$' -or (Test-IzAdi ($Iz.Yol -split '\\')[-1] $Terim))
        }
        default {
            $ust = Split-Path $Iz.Yol -Parent
            foreach ($k in $Kokler) {
                $yol = $k.Yol.TrimEnd('\', '/')
                if ($ust.TrimEnd('\', '/') -eq $yol -or ($k.Derin -and $ust -and ([string](Split-Path $ust -Parent)).TrimEnd('\', '/') -eq $yol)) {
                    return Test-IzAdi (Split-Path $Iz.Yol -Leaf) $Terim
                }
            }
            return $false
        }
    }
}

function Remove-ProgramIzi([IzBulgusu[]]$Izler, [string]$Terim, $Kokler = @(@(Get-IzKokleri) + @(Get-OyunKokleri) + @(Get-DiskKokleri))) {
    $klasor = New-YedekKlasoru
    $silinen = 0; $hatalar = @(); $no = 0
    foreach ($i in $Izler) {
        try {
            $ad = if ($i.Terim) { $i.Terim } else { $Terim }
            if (-not (Test-IzIzni $i $ad $Kokler)) { throw 'İzin verilmeyen öğe' }
            $no++
            switch ($i.Tur) {
                'Klasor' {
                    $d = Get-Item -LiteralPath $i.Yol -Force
                    [IO.Directory]::Delete($d.FullName, -not ($d.Attributes -band [IO.FileAttributes]::ReparsePoint))
                }
                'Oyun' {
                    if (Test-Path -LiteralPath $i.Yol -PathType Container) {
                        if (Clear-Klasor $i.Yol) { throw 'Bazı dosyalar kullanımda' }
                        [IO.Directory]::Delete($i.Yol, $false)
                    } else { Remove-Item -LiteralPath $i.Yol -Force -ErrorAction Stop }
                }
                'Dosya' { Remove-Item -LiteralPath $i.Yol -Force -ErrorAction Stop }
                'Kimlik' { [TemizlikKimlik]::Delete($i.Yol, [int]$i.Ek) }
                'Cerez' {
                    Copy-Item -LiteralPath $i.Yol -Destination (Join-Path $klasor "cerez-$no.sqlite")
                    $sql = if ((Split-Path $i.Yol -Leaf) -eq 'cookies.sqlite') { 'DELETE FROM moz_cookies WHERE host = ?1' }
                        else { 'DELETE FROM cookies WHERE host_key = ?1' }
                    [TemizlikSqlite]::Delete($i.Yol, [string[]]@($sql), [string[]]@($i.Ek))
                }
                default {
                    & reg.exe export $i.Yol (Join-Path $klasor "kayit-$no.reg") /y /reg:64 | Out-Null
                    if ($LASTEXITCODE -ne 0) { throw 'Yedek alınamadı' }
                    $kovan, $alt = $i.Yol -split '\\', 2
                    $taban = Open-Kovan $kovan
                    try {
                        if ($i.Tur -eq 'KayitAnahtari') { $taban.DeleteSubKeyTree($alt, $false) }
                        else { $k = $taban.OpenSubKey($alt, $true); try { $k.DeleteValue($i.Ek, $false) } finally { $k.Close() } }
                    } finally { $taban.Close() }
                }
            }
            $silinen++
            Write-Gunluk "İz silindi: $($i.Tur) $($i.Yol)"
        } catch {
            $hatalar += "$($i.Yol) : $($_.Exception.Message)"
            Write-Gunluk "İz silinemedi: $($i.Yol) - $($_.Exception.Message)" 'HATA'
        }
    }
    return [pscustomobject]@{ Silinen = $silinen; Hatalar = $hatalar; Yedek = "$klasor (klasör ve kimlikler yedeklenmez)" }
}

function Get-KuruluProgramlar {
    Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue |
        Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.PSObject.Properties['UninstallString'] }
}

# Programın kendi kaldırıcısı ve mağaza paketi
function Uninstall-Program([string]$Terim, [scriptblock]$Onay) {
    if (-not (Test-Terim $Terim)) { throw 'Ad çok kısa veya korumalı.' }
    foreach ($p in @(Get-KuruluProgramlar | Where-Object { Test-IzAdi $_.DisplayName $Terim })) {
        if (& $Onay "Kaldırıcı çalıştırılsın mı?`n$($p.DisplayName)`n$($p.UninstallString)") {
            Start-Process -FilePath cmd.exe -ArgumentList "/c `"$($p.UninstallString)`"" -Wait
        }
    }
    foreach ($a in @(Get-AppxPackage | Where-Object { Test-IzAdi $_.Name $Terim })) {
        if (& $Onay "Paket kaldırılsın mı?`n$($a.Name)") { Remove-AppxPackage -Package $a.PackageFullName -ErrorAction Stop }
    }
}
