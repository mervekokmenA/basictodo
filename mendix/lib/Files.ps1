# Silinmiş programların C: üzerindeki kalıntı klasörleri
class KalintiBulgusu {
    [string]$Yol
    [string]$Kok
    [double]$BoyutMB
    [datetime]$SonDegisim
    [bool]$ExeVar
}

# Sistem ve ortak klasörler: asla listelenmez
$script:KorunanAdlar = @('microsoft', 'windows', 'windowsapps', 'windowsnt', 'windowsdefender', 'windowsmail',
    'windowsmediaplayer', 'windowsphotoviewer', 'windowssidebar', 'windowspowershell', 'windowskits', 'commonfiles',
    'internetexplorer', 'modifiablewindowsapps', 'packages', 'packagecache', 'programs', 'temp', 'microsoftnet',
    'msbuild', 'referenceassemblies', 'dotnet', 'uninstallinformation', 'installshieldinstallationinformation',
    'ssh', 'usoshared', 'usoprivate', 'softwaredistribution', 'regid199106com', 'connecteddevicesplatform',
    'crashdumps', 'd3dscache', 'comms', 'publishers', 'virtualstore', 'nvidia', 'nvidiacorporation', 'intel',
    'amd', 'realtek', 'applicationdata', 'desktop', 'documents', 'startmenu', 'templates', 'history',
    'temporaryinternetfiles', 'placeholdertilelogofolder', 'peerdistrepub', 'identities', 'mendix')

$script:SadeAdlar = New-Object 'System.Collections.Generic.Dictionary[string,string]'
function ConvertTo-SadeAd([string]$Ad) {
    $s = $null
    if (-not $script:SadeAdlar.TryGetValue($Ad, [ref]$s)) {
        $s = $Ad.ToLowerInvariant() -replace '[^a-z0-9]', ''
        $script:SadeAdlar[$Ad] = $s
    }
    return $s
}

function Get-KalintiKokleri {
    @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramData, $env:LOCALAPPDATA, $env:APPDATA,
        (Join-Path $env:LOCALAPPDATA 'Programs')) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique
}

# Kurulu programların adları ve kullanılan yollar. Hata olursa tarama durur.
function Get-KuruluIzleri {
    $adlar = New-Object System.Collections.Generic.List[string]
    $yollar = New-Object System.Collections.Generic.List[string]
    $anahtarlar = @(
        'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*')
    $programlar = @(Get-ItemProperty -Path $anahtarlar -ErrorAction SilentlyContinue)
    if ($programlar.Count -eq 0) { throw 'Kurulu program listesi alınamadı.' }
    foreach ($p in $programlar) {
        foreach ($alan in 'DisplayName', 'Publisher', 'PSChildName') {
            if ($p.PSObject.Properties[$alan]) { $adlar.Add([string]$p.$alan) }
        }
        foreach ($alan in 'InstallLocation', 'UninstallString', 'DisplayIcon') {
            if ($p.PSObject.Properties[$alan]) {
                $ham = ([string]$p.$alan).Trim('"', ' ')
                $exe = Get-ExeYolu ([string]$p.$alan)
                if ($exe) { $yollar.Add($exe) } elseif ($ham -match '^[A-Za-z]:\\') { $yollar.Add($ham) }
            }
        }
    }
    foreach ($s in @(Get-CimInstance Win32_Service)) { $y = Get-ExeYolu $s.PathName; if ($y) { $yollar.Add($y) } }
    foreach ($s in @(Get-Process)) { try { if ($s.Path) { $yollar.Add($s.Path) } } catch { Write-Verbose $_ } }
    foreach ($g in @(Get-ScheduledTask)) {
        foreach ($a in @($g.Actions)) {
            if ($a.PSObject.Properties['Execute'] -and $a.Execute) {
                $yollar.Add([Environment]::ExpandEnvironmentVariables($a.Execute).Trim('"'))
            }
        }
    }
    foreach ($a in @(Get-AppxPackage)) { $adlar.Add($a.Name); $adlar.Add($a.PublisherId) }
    $kabuk = New-Object -ComObject WScript.Shell
    $menuler = @("$env:ProgramData\Microsoft\Windows\Start Menu", "$env:APPDATA\Microsoft\Windows\Start Menu",
        "$env:PUBLIC\Desktop", [Environment]::GetFolderPath('Desktop'))
    foreach ($l in @(Get-ChildItem -Path $menuler -Recurse -Filter *.lnk -ErrorAction SilentlyContinue)) {
        $hedef = $kabuk.CreateShortcut($l.FullName).TargetPath
        if ($hedef -and (Test-Path -LiteralPath $hedef)) { $yollar.Add($hedef); $adlar.Add($l.BaseName) }
    }
    return @{ Adlar = @($adlar | ForEach-Object { ConvertTo-SadeAd $_ } | Where-Object { $_.Length -ge 3 } | Select-Object -Unique)
        Yollar = @($yollar | Select-Object -Unique) }
}

function Test-KlasorKullanimda([string]$Yol, [string[]]$Adlar, [string[]]$Yollar) {
    $onek = $Yol.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
    foreach ($y in $Yollar) {
        if ($y -and ($y.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar).StartsWith($onek, 'OrdinalIgnoreCase')) { return $true }
    }
    $sade = ConvertTo-SadeAd (Split-Path $Yol -Leaf)
    if ($sade.Length -lt 3 -or $script:KorunanAdlar -contains $sade) { return $true }
    foreach ($a in $Adlar) {
        if ($a.Contains($sade) -or ($a.Length -ge 4 -and $sade.Contains($a))) { return $true }
    }
    return $false
}

# Bağlantıları (junction) izlemeden boyut ve tarih
function Measure-Klasor([string]$Yol, [datetime]$Sinir = [datetime]::MaxValue) {
    $boyut = 0L; $exe = $false
    $son = [IO.Directory]::GetLastWriteTime($Yol)
    $yigin = New-Object System.Collections.Generic.Stack[string]
    $yigin.Push($Yol)
    # Sınırdan yeni dosya görülürse erken çıkar: klasör zaten atlanacak
    while ($yigin.Count -and $son -le $Sinir) {
        foreach ($o in (New-Object IO.DirectoryInfo($yigin.Pop())).GetFileSystemInfos()) {
            if ($o.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
            if ($o.LastWriteTime -gt $son) { $son = $o.LastWriteTime }
            if ($o -is [IO.DirectoryInfo]) { $yigin.Push($o.FullName) }
            else { $boyut += $o.Length; if ($o.Extension -eq '.exe') { $exe = $true } }
        }
    }
    return @{ Boyut = $boyut; Son = $son; Exe = $exe }
}

function Find-KalintiKlasor([string[]]$Kokler = @(Get-KalintiKokleri), $Izler = (Get-KuruluIzleri), [int]$EnAzGun = 30) {
    foreach ($kok in $Kokler) {
        foreach ($d in @(Get-ChildItem -LiteralPath $kok -Directory -Force -ErrorAction SilentlyContinue)) {
            try {
                if ($d.Attributes -band ([IO.FileAttributes]::ReparsePoint -bor [IO.FileAttributes]::System)) { continue }
                if (Test-KlasorKullanimda $d.FullName $Izler.Adlar $Izler.Yollar) { continue }
                $sinir = (Get-Date).AddDays(-$EnAzGun)
                $o = Measure-Klasor $d.FullName $sinir
                if ($o.Son -gt $sinir) { continue }
                $b = [KalintiBulgusu]::new()
                $b.Yol = $d.FullName; $b.Kok = $kok; $b.BoyutMB = [math]::Round($o.Boyut / 1MB, 2)
                $b.SonDegisim = $o.Son; $b.ExeVar = $o.Exe
                $b
            } catch { Write-Gunluk "Taranamadı: $($d.FullName) - $($_.Exception.Message)" 'UYARI' }
        }
    }
}

function Remove-KalintiKlasor([KalintiBulgusu[]]$Bulgular, [string[]]$Kokler = @(Get-KalintiKokleri), [switch]$Kalici) {
    $silinen = 0; $hatalar = @()
    foreach ($b in $Bulgular) {
        try {
            $d = Get-Item -LiteralPath $b.Yol -Force -ErrorAction Stop
            # Güvenlik: yalnızca taranan kökün doğrudan alt klasörü
            if ($Kokler -notcontains $d.Parent.FullName -or
                $script:KorunanAdlar -contains (ConvertTo-SadeAd $d.Name) -or
                ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'İzin verilmeyen klasör' }
            if ($Kalici) { [IO.Directory]::Delete($d.FullName, $true) }
            else {
                Add-Type -AssemblyName Microsoft.VisualBasic
                [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($d.FullName, 'OnlyErrorDialogs', 'SendToRecycleBin')
            }
            $silinen++
            Write-Gunluk "Klasör silindi: $($d.FullName)"
        } catch {
            $hatalar += "$($b.Yol) : $($_.Exception.Message)"
            Write-Gunluk "Klasör silinemedi: $($b.Yol) - $($_.Exception.Message)" 'HATA'
        }
    }
    $yer = if ($Kalici) { 'Yok (kalıcı silindi)' } else { 'Geri Dönüşüm Kutusu' }
    return [pscustomobject]@{ Silinen = $silinen; Hatalar = $hatalar; Yedek = $yer }
}
