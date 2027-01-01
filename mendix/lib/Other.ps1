# Gözden kaçan alanlar: kısayol, görev, hizmet, güvenlik duvarı, PATH, birlikte aç
class DigerBulgu {
    [ValidateSet('Kisayol','Gorev','Hizmet','GuvenlikDuvari','Path','BirlikteAc')][string]$Tur
    [string]$Ad
    [string]$Hedef
    [string]$Ek
}

$script:PathAnahtari = @{ HKLM = 'SYSTEM\CurrentControlSet\Control\Session Manager\Environment'; HKCU = 'Environment' }
$script:UygulamaKok = 'SOFTWARE\Classes\Applications'

$script:DuvarKok = 'SYSTEM\CurrentControlSet\Services\SharedAccess\Parameters\FirewallPolicy\FirewallRules'

# Kural metninden program yolu; Windows'un kendi kuralları atlanır
function Get-DuvarProgrami([string]$Kural, [string]$WindowsKlasoru = $env:SystemRoot) {
    if ($Kural -notmatch '\|App=([^|]+)') { return $null }
    $h = [Environment]::ExpandEnvironmentVariables($Matches[1])
    if ($WindowsKlasoru -and $h.StartsWith("$WindowsKlasoru\", 'OrdinalIgnoreCase')) { return $null }
    return $h
}

function New-Diger($Tur, $Ad, $Hedef, $Ek = '') {
    $b = [DigerBulgu]::new(); $b.Tur = $Tur; $b.Ad = $Ad; $b.Hedef = $Hedef; $b.Ek = $Ek
    return $b
}

# Yalnızca eksik sabit sürücü yollarını çıkarır; sıra korunur
function Get-PathTemiz([string]$Deger, [scriptblock]$Eksik) {
    $kalan = @($Deger -split ';' | Where-Object {
        $_ -and -not (& $Eksik ([Environment]::ExpandEnvironmentVariables($_.Trim('"'))))
    })
    return $kalan -join ';'
}

function Find-Diger {
    # Her bölüm ayrı korunur: biri hata verirse diğerleri sürer
    $bolumler = [ordered]@{
        'Kısayollar' = {
            $kabuk = New-Object -ComObject WScript.Shell
            $yerler = "$env:ProgramData\Microsoft\Windows\Start Menu", "$env:APPDATA\Microsoft\Windows\Start Menu",
                "$env:PUBLIC\Desktop", [Environment]::GetFolderPath('Desktop')
            foreach ($l in @(Get-ChildItem -Path $yerler -Recurse -Filter *.lnk -ErrorAction SilentlyContinue)) {
                $h = $kabuk.CreateShortcut($l.FullName).TargetPath
                if ($h -and (Test-YolEksik $h)) { New-Diger 'Kisayol' $l.FullName $h }
            }
        }
        'Görevler' = {
            foreach ($g in @(Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' })) {
                $yollar = @($g.Actions | Where-Object { $_.PSObject.Properties['Execute'] } |
                    ForEach-Object { [Environment]::ExpandEnvironmentVariables($_.Execute).Trim('"') })
                if ($yollar.Count -and @($yollar | Where-Object { -not (Test-YolEksik $_) }).Count -eq 0) {
                    New-Diger 'Gorev' $g.TaskName $yollar[0] $g.TaskPath
                }
            }
        }
        'Hizmetler' = {
            foreach ($s in @(Get-CimInstance Win32_Service)) {
                $h = Get-ExeYolu $s.PathName
                if ($h -and -not $h.StartsWith($env:SystemRoot, 'OrdinalIgnoreCase') -and (Test-YolEksik $h)) { New-Diger 'Hizmet' $s.Name $h }
            }
        }
        'Güvenlik duvarı' = {
            $taban = Open-Kovan 'HKLM'
            try {
                $k = $taban.OpenSubKey($script:DuvarKok)
                foreach ($ad in $k.GetValueNames()) {
                    $h = Get-DuvarProgrami ([string]$k.GetValue($ad))
                    if ($h -and (Test-YolEksik $h)) { New-Diger 'GuvenlikDuvari' $ad $h }
                }
            } finally { $taban.Close() }
        }
        'PATH' = {
            foreach ($kovan in 'HKLM', 'HKCU') {
                $taban = Open-Kovan $kovan
                try {
                    $deger = [string]$taban.OpenSubKey($script:PathAnahtari[$kovan]).GetValue('Path', '', 'DoNotExpandEnvironmentNames')
                    foreach ($p in ($deger -split ';' | Where-Object { $_ })) {
                        if (-not (Get-PathTemiz $p { param($y) Test-YolEksik $y })) { New-Diger 'Path' "$kovan PATH" $p $kovan }
                    }
                } finally { $taban.Close() }
            }
        }
        'Birlikte aç' = {
            foreach ($kovan in 'HKLM', 'HKCU') {
                $taban = Open-Kovan $kovan
                try {
                    $ana = $taban.OpenSubKey($script:UygulamaKok)
                    if ($null -eq $ana) { continue }
                    foreach ($ad in $ana.GetSubKeyNames()) {
                        $k = $ana.OpenSubKey("$ad\shell\open\command")
                        if ($null -eq $k) { continue }
                        $h = Get-ExeYolu ([string]$k.GetValue(''))
                        if ($h -and (Test-YolEksik $h)) { New-Diger 'BirlikteAc' $ad $h $kovan }
                    }
                } finally { $taban.Close() }
            }
        }
    }
    foreach ($ad in $bolumler.Keys) {
        try { & $bolumler[$ad] } catch { Write-Gunluk "$ad taranamadı: $($_.Exception.Message)" 'UYARI' }
    }
}

function Remove-Diger([DigerBulgu[]]$Bulgular) {
    $klasor = New-YedekKlasoru
    $silinen = 0; $hatalar = @(); $no = 0; $duvarYedegi = $false
    # Güvenlik duvarı kuralları tek seferde silinir
    $duvar = @($Bulgular | Where-Object { $_.Tur -eq 'GuvenlikDuvari' -and (Test-YolEksik $_.Hedef) })
    if ($duvar.Count) {
        try {
            & netsh.exe advfirewall export (Join-Path $klasor 'duvar.wfw') | Out-Null
            if ($LASTEXITCODE -ne 0) { throw 'Yedek alınamadı' }
            $duvarYedegi = $true
            Remove-NetFirewallRule -Name ([string[]]@($duvar | ForEach-Object { $_.Ad })) -ErrorAction Stop
            $silinen += $duvar.Count
            Write-Gunluk "Güvenlik duvarı kuralı silindi: $($duvar.Count)"
            $Bulgular = @($Bulgular | Where-Object { $duvar -notcontains $_ })
        } catch { Write-Gunluk "Toplu silme olmadı, tek tek: $($_.Exception.Message)" 'UYARI' }
    }
    foreach ($b in $Bulgular) {
        try {
            $no++
            $hedef = [Environment]::ExpandEnvironmentVariables($b.Hedef.Trim('"'))
            if (-not (Test-YolEksik $hedef)) { throw 'Hedef artık mevcut' }
            switch ($b.Tur) {
                'Kisayol' {
                    if ([IO.Path]::GetExtension($b.Ad) -ne '.lnk') { throw 'Kısayol değil' }
                    Copy-Item -LiteralPath $b.Ad -Destination (Join-Path $klasor "kisayol-$no.lnk")
                    Remove-Item -LiteralPath $b.Ad -Force
                }
                'Gorev' {
                    Export-ScheduledTask -TaskName $b.Ad -TaskPath $b.Ek | Set-Content -LiteralPath (Join-Path $klasor "gorev-$no.xml")
                    Unregister-ScheduledTask -TaskName $b.Ad -TaskPath $b.Ek -Confirm:$false
                }
                'Hizmet' {
                    & reg.exe export "HKLM\SYSTEM\CurrentControlSet\Services\$($b.Ad)" (Join-Path $klasor "hizmet-$no.reg") /y | Out-Null
                    if ($LASTEXITCODE -ne 0) { throw 'Yedek alınamadı' }
                    & sc.exe delete $b.Ad | Out-Null
                    if ($LASTEXITCODE -ne 0) { throw "Hizmet silinemedi ($LASTEXITCODE)" }
                }
                'GuvenlikDuvari' {
                    if (-not $duvarYedegi) {
                        & netsh.exe advfirewall export (Join-Path $klasor 'duvar.wfw') | Out-Null
                        if ($LASTEXITCODE -ne 0) { throw 'Yedek alınamadı' }
                        $duvarYedegi = $true
                    }
                    Remove-NetFirewallRule -Name $b.Ad -ErrorAction Stop
                }
                'Path' {
                    $taban = Open-Kovan $b.Ek
                    try {
                        $k = $taban.OpenSubKey($script:PathAnahtari[$b.Ek], $true)
                        try {
                            $eski = [string]$k.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
                            Set-Content -LiteralPath (Join-Path $klasor "path-$no.txt") -Value $eski -Encoding UTF8
                            $yeni = (@($eski -split ';' | Where-Object { $_ -and $_ -ne $b.Hedef }) -join ';')
                            $k.SetValue('Path', $yeni, $k.GetValueKind('Path'))
                        } finally { $k.Close() }
                    } finally { $taban.Close() }
                }
                'BirlikteAc' {
                    if ($b.Ad -match '^$|\\') { throw 'İzin verilmeyen anahtar' }
                    & reg.exe export "$($b.Ek)\$($script:UygulamaKok)\$($b.Ad)" (Join-Path $klasor "ac-$no.reg") /y /reg:64 | Out-Null
                    if ($LASTEXITCODE -ne 0) { throw 'Yedek alınamadı' }
                    $taban = Open-Kovan $b.Ek
                    try { $taban.DeleteSubKeyTree("$($script:UygulamaKok)\$($b.Ad)", $true) } finally { $taban.Close() }
                }
            }
            $silinen++
            Write-Gunluk "Silindi: $($b.Tur) $($b.Ad)"
        } catch {
            $hatalar += "$($b.Ad) : $($_.Exception.Message)"
            Write-Gunluk "Silinemedi: $($b.Ad) - $($_.Exception.Message)" 'HATA'
        }
    }
    return [pscustomobject]@{ Silinen = $silinen; Hatalar = $hatalar; Yedek = $klasor }
}
