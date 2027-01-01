# Platformdan bağımsız testler
$ErrorActionPreference = 'Stop'
$lib = Join-Path $PSScriptRoot '../lib'
foreach ($m in 'Core', 'Registry', 'Native', 'Accounts', 'Edge') { . (Join-Path $lib "$m.ps1") }
$script:hata = 0
function Assert($Kosul, $Ad) { if ($Kosul) { "OK   $Ad" } else { "HATA $Ad"; $script:hata++ } }

foreach ($f in Get-ChildItem (Join-Path $PSScriptRoot '..') -Recurse -Filter *.ps1) {
    $e = $null
    [void][Management.Automation.Language.Parser]::ParseFile($f.FullName, [ref]$null, [ref]$e)
    Assert ($e.Count -eq 0) "sözdizimi $($f.Name)"
}
Assert ((Get-ExeYolu '"C:\A B\u.exe" /S') -eq 'C:\A B\u.exe') 'tırnaklı yol'
Assert ((Get-ExeYolu 'C:\A B\u.exe,0') -eq 'C:\A B\u.exe') 'simge yolu'
Assert ($null -eq (Get-ExeYolu 'MsiExec.exe /X{1}')) 'msiexec atlanır'
Assert (-not (Test-YolEksik '\\sunucu\a.exe')) 'ağ yolu korunur'
Assert ((Hide-Eposta 'abc@ornek.com') -eq 'a***@ornek.com') 'maskeleme'
$b = New-Bulgu 'Anahtar' 'HKLM' $script:KaldirKok '' '' @()
Assert (-not (Test-SilmeIzni $b)) 'kök silinemez'
$b.AltAnahtar = "$script:KaldirKok\X"; Assert (Test-SilmeIzni $b) 'alt anahtar silinir'
$b.AltAnahtar = 'SYSTEM\X'; Assert (-not (Test-SilmeIzni $b)) 'dış anahtar reddi'

$kutuphane = if ($env:OS -eq 'Windows_NT') { 'winsqlite3' } else { 'libsqlite3.so.0' }
Initialize-Sqlite $kutuphane
$dizin = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid())
[void](New-Item -ItemType Directory $dizin)
$script:VeriKlasoru = Join-Path $dizin 'veri'
try {
    $db = Join-Path $dizin 'Web Data'
    [IO.File]::WriteAllBytes($db, [byte[]]@())
    foreach ($q in 'CREATE TABLE autofill(name TEXT, value TEXT)',
        "INSERT INTO autofill VALUES('email','eski@ornek.com'),('email','yeni@ornek.com'),('ad','Ali')") {
        [void][TemizlikSqlite]::Query($db, $q, $null)
    }
    $bulunan = @(Find-ProfilHesaplari 'Chrome' $dizin)
    Assert ($bulunan.Count -eq 2) 'e-posta bulunur'
    $s = Remove-EskiHesap @($bulunan | Where-Object Eposta -eq 'eski@ornek.com')
    Assert ($s.Silinen -eq 1 -and $s.Hatalar.Count -eq 0) 'silme başarılı'
    $kalan = [TemizlikSqlite]::Query($db, 'SELECT value FROM autofill ORDER BY value', $null)
    Assert ($kalan.Length -eq 2 -and $kalan[1][0] -eq 'yeni@ornek.com') 'diğerleri korunur'
    Assert (@(Get-ChildItem $s.Yedek -Filter 'db-*').Count -eq 1) 'yedek alınır'
} finally { Remove-Item -LiteralPath $dizin -Recurse -Force }
if ($script:hata) { exit 1 }
