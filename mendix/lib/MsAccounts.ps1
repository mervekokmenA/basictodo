# Microsoft'un önerdiği hesaplar. Önbellek şifreli: adres seçilemez, tümü sıfırlanır.
function Get-MsOnbellek {
    $y = $env:LOCALAPPDATA
    $klasorler = @("$y\Microsoft\TokenBroker", "$y\Microsoft\IdentityCache", "$y\Microsoft\OneAuth",
        "$y\Packages\Microsoft.AAD.BrokerPlugin_cw5n1h2txyewy\AC\TokenBroker",
        "$y\Packages\Microsoft.AAD.BrokerPlugin_cw5n1h2txyewy\LocalState",
        "$y\Packages\Microsoft.Windows.CloudExperienceHost_cw5n1h2txyewy\AC\TokenBroker")
    $anahtarlar = @('HKCU\SOFTWARE\Microsoft\IdentityCRL\UserExtendedProperties',
        'HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\AAD\Storage',
        'HKCU\SOFTWARE\Microsoft\Office\16.0\Common\Identity\Identities',
        'HKCU\SOFTWARE\Microsoft\Office\16.0\Common\Identity\Profiles',
        'HKU\.DEFAULT\Software\Microsoft\IdentityCRL\StoredIdentities')
    return @{ Klasorler = $klasorler; Anahtarlar = $anahtarlar }
}

function Reset-MsHesaplari {
    $o = Get-MsOnbellek
    $klasor = New-YedekKlasoru
    $silinen = 0; $hatalar = @(); $no = 0
    Get-Process -Name OUTLOOK, WINWORD, EXCEL, POWERPNT, Teams, ms-teams, OneDrive, msedge, Microsoft.AAD.BrokerPlugin -ErrorAction SilentlyContinue |
        Stop-Process -Force -ErrorAction SilentlyContinue
    foreach ($d in $o.Klasorler) {
        if (-not (Test-Path -LiteralPath $d)) { continue }
        try {
            $atlanan = Clear-Klasor $d
            if ($atlanan) { $hatalar += "$d : $atlanan öğe atlandı" }
            $silinen++
        } catch { $hatalar += "$d : $($_.Exception.Message)" }
    }
    foreach ($a in $o.Anahtarlar) {
        try {
            if (-not (Test-Path -LiteralPath "Registry::$($a -replace '^HKCU', 'HKEY_CURRENT_USER' -replace '^HKU', 'HKEY_USERS')")) { continue }
            $no++
            & reg.exe export $a (Join-Path $klasor "ms-$no.reg") /y | Out-Null
            if ($LASTEXITCODE -ne 0) { throw 'Yedek alınamadı' }
            & reg.exe delete $a /f | Out-Null
            if ($LASTEXITCODE -ne 0) { throw 'Silinemedi' }
            $silinen++
        } catch { $hatalar += "$a : $($_.Exception.Message)" }
    }
    foreach ($h in $hatalar) { Write-Gunluk $h 'HATA' }
    Write-Gunluk "Microsoft hesap önbelleği sıfırlandı ($silinen)"
    return [pscustomobject]@{ Silinen = $silinen; Hatalar = $hatalar; Yedek = $klasor }
}
