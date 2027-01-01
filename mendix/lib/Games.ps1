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
$script:GameUxKok = 'SOFTWARE\Microsoft\Windows\CurrentVersion\GameUX\Games'

function Get-Alan($Nesne, [string]$Ad) {
    if ($Nesne.PSObject.Properties[$Ad]) { return [string]$Nesne.$Ad }
    return ''
}

# Program dosyası hâlâ duruyor mu
function Test-ProgramDosyasi([string]$Konum, [string]$Simge) {
    if ($Simge -and (Split-Path $Simge -Leaf) -notmatch '^unins' -and $Simge -match '\.exe$' -and (Test-Path -LiteralPath $Simge)) { return $true }
    if ($Konum -match '^[A-Za-z]:\\.' -and (Test-Path -LiteralPath $Konum)) {
        return [bool](Get-ChildItem -LiteralPath $Konum -Recurse -Filter *.exe -File -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -notmatch '^unins' } | Select-Object -First 1)
    }
    return $false
}

# Silinmiş / Belirsiz / Kurulu oyun; listelenmeyecekse boş
function Get-KayitDurumu($P) {
    if (-not (Get-Alan $P 'DisplayName') -or (Get-Alan $P 'SystemComponent') -eq '1') { return '' }
    $yayinci = Get-Alan $P 'Publisher'
    $konum = (Get-Alan $P 'InstallLocation').Trim('"', ' ')
    $oyun = $yayinci -match $script:OyunYayincisi -or ($konum + '\') -match $script:OyunYolu
    if (-not $oyun -and $yayinci -match 'Microsoft') { return '' }
    $saglam = if ($oyun) { 'Kurulu oyun' } else { '' }
    if ((Get-Alan $P 'WindowsInstaller') -eq '1') { return $saglam }
    # Takılı olmayan sürücü: karar verilmez
    if ($konum -match '^[A-Za-z]:') {
        $surucu = New-Object IO.DriveInfo($konum.Substring(0, 1))
        if (-not $surucu.IsReady -or $surucu.DriveType -ne 'Fixed') { return $saglam }
    }
    $komut = Get-Alan $P 'UninstallString'
    $exe = Get-ExeYolu $komut
    $bozuk = -not $komut -or (Get-Alan $P 'NoRemove') -eq '1' -or ($exe -and (Test-YolEksik $exe))
    if (Test-ProgramDosyasi $konum (Get-ExeYolu (Get-Alan $P 'DisplayIcon'))) {
        if ($bozuk) { return 'Belirsiz' }
        return $saglam
    }
    if ($bozuk -or (Test-YolEksik $konum)) { return 'Silinmiş' }
    if ($oyun) { return 'Belirsiz' }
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
    if ($env:USERPROFILE) {
        @{ Yol = "$env:USERPROFILE\Saved Games"; Derin = $true }
        @{ Yol = "$env:USERPROFILE\Downloads"; Derin = $false }
    }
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
        if ($ana) {
            foreach ($ad in $ana.GetSubKeyNames()) {
                $yol = [string]$ana.OpenSubKey($ad).GetValue('MatchedExeFullPath')
                if (Test-YolParcasi $yol $Terim) { New-Iz 'KayitAnahtari' "HKCU\$($script:OyunDepoKok)\$ad" $yol }
            }
        }
        # Windows Oyun Gezgini: başarım ve istatistik önbelleği
        $ana = $taban.OpenSubKey($script:GameUxKok)
        if ($ana) {
            foreach ($ad in $ana.GetSubKeyNames()) {
                $baslik = [string]$ana.OpenSubKey($ad).GetValue('Title')
                if ($baslik -and (Test-IzAdi $baslik $Terim)) { New-Iz 'KayitAnahtari' "HKCU\$($script:GameUxKok)\$ad" $baslik }
            }
        }
    } finally { $taban.Close() }
}
