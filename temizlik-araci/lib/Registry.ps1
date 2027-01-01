# Sahipsiz kayıt tarama ve silme
$script:KaldirKok = 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall'
$script:KaldirKok32 = 'SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall'
$script:AppPathsKok = 'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths'
$script:RunKok = 'SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
$script:RunOnceKok = 'SOFTWARE\Microsoft\Windows\CurrentVersion\RunOnce'
$script:PaylasimKok = 'SOFTWARE\Microsoft\Windows\CurrentVersion\SharedDLLs'
$script:MuiKok = 'SOFTWARE\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache'

function Get-ExeYolu([string]$Komut) {
    if ([string]::IsNullOrWhiteSpace($Komut)) { return $null }
    $k = [Environment]::ExpandEnvironmentVariables($Komut).Trim()
    if ($k -match '^"([^"]+)"') { $yol = $Matches[1] }
    elseif ($k -match '^(.+?\.(exe|dll|bat|cmd|com|ico))(?=$|\s|,)') { $yol = $Matches[1] }
    else { return $null }
    # Sistem araçları kanıt sayılmaz
    if ($yol -match '(^|\\)(msiexec|rundll32|cmd|powershell)(\.exe)?$') { return $null }
    if ($yol -notmatch '^[A-Za-z]:\\') { return $null }
    return $yol
}

# Yalnızca kesin yoksa $true. Belirsizlik: $false
function Test-YolEksik([string]$Yol) {
    if ($Yol -notmatch '^[A-Za-z]:\\') { return $false }
    try {
        $surucu = New-Object IO.DriveInfo($Yol.Substring(0, 1))
        if (-not $surucu.IsReady -or $surucu.DriveType -ne 'Fixed') { return $false }
        [void](Get-Item -LiteralPath $Yol -Force -ErrorAction Stop)
        return $false
    }
    catch [System.Management.Automation.ItemNotFoundException] { return $true }
    catch { return $false }
}

function Open-Kovan([string]$Kovan) {
    $k = if ($Kovan -eq 'HKLM') { [Microsoft.Win32.RegistryHive]::LocalMachine } else { [Microsoft.Win32.RegistryHive]::CurrentUser }
    return [Microsoft.Win32.RegistryKey]::OpenBaseKey($k, [Microsoft.Win32.RegistryView]::Registry64)
}

function New-Bulgu($Tur, $Kovan, $Alt, $Deger, $Kaynak, $Eksik) {
    $b = [KayitBulgusu]::new()
    $b.Tur = $Tur; $b.Kovan = $Kovan; $b.AltAnahtar = $Alt
    $b.DegerAdi = $Deger; $b.Kaynak = $Kaynak; $b.EksikYollar = $Eksik
    return $b
}

function Find-SahipsizKayit {
    $sonuc = New-Object System.Collections.Generic.List[object]
    foreach ($kovan in 'HKLM', 'HKCU') {
        $taban = Open-Kovan $kovan
        try {
            foreach ($kok in $script:KaldirKok, $script:KaldirKok32, $script:AppPathsKok) {
                $ana = $taban.OpenSubKey($kok)
                if ($null -eq $ana) { continue }
                foreach ($ad in $ana.GetSubKeyNames()) {
                    try {
                        $alt = $ana.OpenSubKey($ad)
                        if ($kok -eq $script:AppPathsKok) {
                            $yollar = @(Get-ExeYolu ([string]$alt.GetValue(''))) | Where-Object { $_ }
                            $etiket = "App Paths: $ad"
                        } else {
                            if ($alt.GetValue('SystemComponent') -eq 1) { continue }
                            $yer = ([string]$alt.GetValue('InstallLocation')).Trim('"', ' ')
                            $yollar = @($yer, (Get-ExeYolu ([string]$alt.GetValue('UninstallString'))),
                                (Get-ExeYolu ([string]$alt.GetValue('DisplayIcon')))) | Where-Object { $_ }
                            $etiket = "Program: $([string]$alt.GetValue('DisplayName', $ad))"
                        }
                        $yollar = @($yollar)
                        if ($yollar.Count -gt 0 -and @($yollar | Where-Object { -not (Test-YolEksik $_) }).Count -eq 0) {
                            $sonuc.Add((New-Bulgu 'Anahtar' $kovan "$kok\$ad" '' $etiket $yollar))
                        }
                    } catch { Write-Gunluk "Okunamadı: $kovan\$kok\$ad - $($_.Exception.Message)" 'UYARI' }
                }
            }
            foreach ($kok in $script:RunKok, $script:RunOnceKok, $script:PaylasimKok, $script:MuiKok) {
                $ana = $taban.OpenSubKey($kok)
                if ($null -eq $ana) { continue }
                foreach ($ad in $ana.GetValueNames()) {
                    try {
                        if ($kok -eq $script:PaylasimKok) { $yol = $ad; $etiket = 'Paylaşılan DLL' }
                        elseif ($kok -eq $script:MuiKok) {
                            $yol = Get-ExeYolu ($ad -replace '\.(FriendlyAppName|ApplicationCompany)$', ''); $etiket = 'MuiCache'
                        }
                        else { $yol = Get-ExeYolu ([string]$ana.GetValue($ad)); $etiket = "Başlangıç: $ad" }
                        if ($yol -and (Test-YolEksik $yol)) {
                            $sonuc.Add((New-Bulgu 'Deger' $kovan $kok $ad $etiket @($yol)))
                        }
                    } catch { Write-Gunluk "Okunamadı: $kovan\$kok - $($_.Exception.Message)" 'UYARI' }
                }
            }
        } finally { $taban.Close() }
    }
    return $sonuc.ToArray()
}

# Güvenlik: yalnızca taranan kökler silinebilir
function Test-SilmeIzni([KayitBulgusu]$Bulgu) {
    if ($Bulgu.AltAnahtar -match '\.\.') { return $false }
    if ($Bulgu.Tur -eq 'Anahtar') {
        foreach ($kok in $script:KaldirKok, $script:KaldirKok32, $script:AppPathsKok) {
            if ($Bulgu.AltAnahtar.StartsWith("$kok\", 'OrdinalIgnoreCase') -and
                $Bulgu.AltAnahtar.Substring($kok.Length + 1) -notmatch '^$|\\') { return $true }
        }
        return $false
    }
    return (@($script:RunKok, $script:RunOnceKok, $script:PaylasimKok, $script:MuiKok) -contains $Bulgu.AltAnahtar)
}

function Remove-SahipsizKayit([KayitBulgusu[]]$Bulgular) {
    $klasor = New-YedekKlasoru
    $yedeklenen = @{}
    $silinen = 0; $hatalar = @()
    foreach ($b in $Bulgular) {
        $tam = "$($b.Kovan)\$($b.AltAnahtar)"
        try {
            if (-not (Test-SilmeIzni $b)) { throw 'İzin verilmeyen anahtar' }
            if (@($b.EksikYollar | Where-Object { -not (Test-YolEksik $_) }).Count -gt 0) { throw 'Dosya artık mevcut' }
            if (-not $yedeklenen.ContainsKey($tam)) {
                $dosya = Join-Path $klasor ('kayit-{0}.reg' -f $yedeklenen.Count)
                & reg.exe export $tam $dosya /y /reg:64 | Out-Null
                if ($LASTEXITCODE -ne 0) { throw 'Yedek alınamadı' }
                $yedeklenen[$tam] = $dosya
            }
            $taban = Open-Kovan $b.Kovan
            try {
                if ($b.Tur -eq 'Anahtar') { $taban.DeleteSubKeyTree($b.AltAnahtar, $true) }
                else {
                    $k = $taban.OpenSubKey($b.AltAnahtar, $true)
                    try { $k.DeleteValue($b.DegerAdi, $true) } finally { $k.Close() }
                }
            } finally { $taban.Close() }
            $silinen++
            Write-Gunluk "Silindi: $tam $($b.DegerAdi)"
        } catch {
            $hatalar += "$tam : $($_.Exception.Message)"
            Write-Gunluk "Silinemedi: $tam - $($_.Exception.Message)" 'HATA'
        }
    }
    return [pscustomobject]@{ Silinen = $silinen; Hatalar = $hatalar; Yedek = $klasor }
}
