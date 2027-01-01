# Oyunlar ve hayalet kayıtlar: listeleme ve oyuna özel izler
class ProgramKaydi {
    [string]$Ad
    [string]$Yayinci
    [string]$Durum
}

$script:OyunYayincisi = 'Electronic Arts|Ubisoft|Rockstar|Valve|Epic Games|Riot|Blizzard|Activision|Bethesda|CD PROJEKT|GOG|Square Enix|Capcom|SEGA|2K|Mojang|Xbox Game Studios'
$script:OyunYolu = '\\(steamapps|EA Games|Origin Games|Epic Games|Ubisoft|Rockstar Games|Riot Games|GOG Galaxy|XboxGames)\\'
$script:UyumKok = 'SOFTWARE\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Compatibility Assistant\Store'
$script:OyunDepoKok = 'System\GameConfigStore\Children'

function Get-Alan($Nesne, [string]$Ad) {
    if ($Nesne.PSObject.Properties[$Ad]) { return [string]$Nesne.$Ad }
    return ''
}

# Listeye girecek durum; girmeyecekse boş
function Get-KayitDurumu($P) {
    if (-not (Get-Alan $P 'DisplayName') -or (Get-Alan $P 'SystemComponent') -eq '1') { return '' }
    $yayinci = Get-Alan $P 'Publisher'
    $kaldirici = Get-Alan $P 'UninstallString'
    if ($yayinci -match $script:OyunYayincisi -or ((Get-Alan $P 'InstallLocation') + '\') -match $script:OyunYolu) { return 'Oyun' }
    if ($yayinci -match 'Microsoft') { return '' }
    if (-not $kaldirici -or (Get-Alan $P 'NoRemove') -eq '1') { return 'Kaldırıcı yok' }
    $exe = Get-ExeYolu $kaldirici
    if ($exe -and (Test-YolEksik $exe)) { return 'Dosyası yok' }
    return ''
}

function Get-OyunVeHayalet {
    Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue |
        ForEach-Object {
            $durum = Get-KayitDurumu $_
            if ($durum) {
                $k = [ProgramKaydi]::new()
                $k.Ad = Get-Alan $_ 'DisplayName'; $k.Yayinci = Get-Alan $_ 'Publisher'; $k.Durum = $durum
                $k
            }
        } | Sort-Object Ad -Unique
}

function Get-OyunKokleri {
    $belgeler = [Environment]::GetFolderPath('MyDocuments')
    if ($belgeler) { @{ Yol = $belgeler; Derin = $true } }
    if ($env:USERPROFILE) { @{ Yol = "$env:USERPROFILE\Saved Games"; Derin = $true } }
    if (${env:ProgramFiles(x86)}) { @{ Yol = "${env:ProgramFiles(x86)}\Steam\steamapps\common"; Derin = $false } }
}

# Yolun herhangi bir parçası program adıyla eşleşiyor mu
function Test-YolParcasi([string]$Yol, [string]$Terim) {
    foreach ($p in ($Yol -split '\\')) {
        if ($p -and (Test-IzAdi ($p -replace '\.(exe|lnk)(\..*)?$', '') $Terim)) { return $true }
    }
    return $false
}

function Find-OyunKaydi([string]$Terim) {
    $taban = Open-Kovan 'HKCU'
    try {
        foreach ($kok in $script:MuiKok, $script:UyumKok) {
            $ana = $taban.OpenSubKey($kok)
            if ($null -eq $ana) { continue }
            foreach ($ad in $ana.GetValueNames()) {
                if (Test-YolParcasi $ad $Terim) { New-Iz 'KayitDegeri' "HKCU\$kok" $ad }
            }
        }
        $ana = $taban.OpenSubKey($script:OyunDepoKok)
        if ($null -eq $ana) { return }
        foreach ($ad in $ana.GetSubKeyNames()) {
            $yol = [string]$ana.OpenSubKey($ad).GetValue('MatchedExeFullPath')
            if (Test-YolParcasi $yol $Terim) { New-Iz 'KayitAnahtari' "HKCU\$($script:OyunDepoKok)\$ad" $yol }
        }
    } finally { $taban.Close() }
}
