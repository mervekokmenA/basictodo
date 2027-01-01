# Diğer diskler ve oyun başlatıcı kalıntıları (Steam, Epic)
$script:SteamIzDeseni = '[\\/](userdata[\\/]\d+[\\/]\d+|steamapps[\\/](appmanifest_\d+\.acf|shadercache[\\/]\d+|workshop[\\/]content[\\/]\d+))$'
$script:EpicIzDeseni = '[\\/]Epic[\\/]EpicGamesLauncher[\\/]Data[\\/]Manifests[\\/][^\\/]+\.item$'

function Get-VdfKutuphaneleri([string]$Metin) {
    return @([regex]::Matches($Metin, '"path"\s+"([^"]+)"') | ForEach-Object { $_.Groups[1].Value.Replace('\\', '\') })
}

function Get-SteamKoku {
    $k = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Software\Valve\Steam')
    if ($null -eq $k) { return $null }
    try { return ([string]$k.GetValue('SteamPath')).Replace('/', '\') } finally { $k.Close() }
}

function Get-SteamKutuphaneleri([string]$Kok) {
    if (-not $Kok) { return @() }
    $vdf = Join-Path $Kok 'steamapps/libraryfolders.vdf'
    $liste = @($Kok)
    if (Test-Path -LiteralPath $vdf) { $liste += Get-VdfKutuphaneleri (Get-Content -LiteralPath $vdf -Raw -Encoding UTF8) }
    return @($liste | Select-Object -Unique)
}

# Tüm sabit disklerdeki olağan oyun ve program klasörleri
function Get-DiskKokleri {
    foreach ($s in [IO.DriveInfo]::GetDrives()) {
        if (-not $s.IsReady -or $s.DriveType -ne 'Fixed') { continue }
        $r = $s.RootDirectory.FullName
        @{ Yol = $r; Derin = $false }
        foreach ($ad in 'Games', 'Oyunlar', 'EA Games', 'Epic Games', 'XboxGames', 'Program Files', 'Program Files (x86)') {
            @{ Yol = (Join-Path $r $ad); Derin = $true }
        }
    }
    foreach ($l in @(Get-SteamKutuphaneleri (Get-SteamKoku))) { @{ Yol = (Join-Path $l 'steamapps\common'); Derin = $false } }
}

# Steam oyun kimliğinden adı bulur; bildirim dosyası ve kullanıcı verisi
function Find-SteamIzi([string]$Terim, [string]$Kok = (Get-SteamKoku)) {
    foreach ($l in @(Get-SteamKutuphaneleri $Kok)) {
        $apps = Join-Path $l 'steamapps'
        foreach ($m in @(Get-ChildItem -Path (Join-Path $apps 'appmanifest_*.acf') -ErrorAction SilentlyContinue)) {
            $metin = Get-Content -LiteralPath $m.FullName -Raw -Encoding UTF8
            if ($metin -notmatch '"name"\s+"([^"]+)"') { continue }
            $ad = $Matches[1]
            if (-not (Test-IzAdi $ad $Terim) -or $m.Name -notmatch '_(\d+)\.acf$') { continue }
            $no = $Matches[1]
            New-Iz 'Oyun' $m.FullName $ad
            $yollar = @((Join-Path $apps "shadercache/$no"), (Join-Path $apps "workshop/content/$no"))
            $yollar += @(Get-ChildItem -LiteralPath (Join-Path $Kok 'userdata') -Directory -ErrorAction SilentlyContinue |
                ForEach-Object { Join-Path $_.FullName $no })
            $yollar += @(Get-ChildItem -LiteralPath (Join-Path $Kok 'userdata') -Directory -ErrorAction SilentlyContinue |
                ForEach-Object { Join-Path $_.FullName "760\remote\$no" })  # ekran görüntüleri
            foreach ($y in $yollar) { if (Test-Path -LiteralPath $y) { New-Iz 'Oyun' (Get-Item -LiteralPath $y).FullName $ad } }
        }
    }
}

function Find-EpicIzi([string]$Terim, [string]$Klasor = "$env:ProgramData\Epic\EpicGamesLauncher\Data\Manifests") {
    foreach ($m in @(Get-ChildItem -Path (Join-Path $Klasor '*.item') -ErrorAction SilentlyContinue)) {
        try {
            $ad = [string](Get-Content -LiteralPath $m.FullName -Raw -Encoding UTF8 | ConvertFrom-Json).DisplayName
            if ($ad -and (Test-IzAdi $ad $Terim)) { New-Iz 'Oyun' $m.FullName $ad }
        } catch { Write-Gunluk "Epic bildirimi okunamadı: $($_.Exception.Message)" 'UYARI' }
    }
}
