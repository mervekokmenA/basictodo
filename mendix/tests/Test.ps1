# Platformdan bağımsız testler
$ErrorActionPreference = 'Stop'
$lib = Join-Path $PSScriptRoot '../lib'
foreach ($m in 'Core', 'Registry', 'Native', 'Accounts', 'Edge', 'Files', 'Traces', 'History', 'MsAccounts', 'Games', 'Other', 'Launchers') { . (Join-Path $lib "$m.ps1") }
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

    $kok = Join-Path $dizin 'kok'
    foreach ($ad in 'EskiOyun', 'Kurulu App', 'Microsoft') {
        [void](New-Item -ItemType Directory (Join-Path $kok $ad) -Force)
        Set-Content (Join-Path $kok "$ad/a.txt") 'x'
    }
    $izler = @{ Adlar = @('kuruluapp'); Yollar = @() }
    $k = @(Find-KalintiKlasor -Kokler $kok -Izler $izler -EnAzGun -1)
    Assert ($k.Count -eq 1 -and (Split-Path $k[0].Yol -Leaf) -eq 'EskiOyun') 'kalıntı bulunur'
    Assert (Test-KlasorKullanimda (Join-Path $kok 'EskiOyun') @() @((Join-Path $kok 'EskiOyun/x.exe'))) 'kullanılan yol korunur'
    $r = Remove-KalintiKlasor $k -Kokler $dizin -Kalici
    Assert ($r.Silinen -eq 0) 'kök dışı reddedilir'
    $r = Remove-KalintiKlasor $k -Kokler $kok -Kalici
    Assert ($r.Silinen -eq 1 -and -not (Test-Path $k[0].Yol)) 'kalıntı silinir'

    $iz = Join-Path $dizin 'iz'
    foreach ($ad in 'Claude', 'Anthropic/Claude', 'AnthropicClaude', 'Baska') {
        [void](New-Item -ItemType Directory (Join-Path $iz $ad) -Force)
    }
    Set-Content (Join-Path $iz '.claude.json') '{}'
    $kokler = @(@{ Yol = $iz; Derin = $true })
    $bul = @(Find-DosyaIzi 'Claude' $kokler)
    Assert ($bul.Count -eq 4) 'program izleri bulunur'
    Assert (-not (Test-Terim 'Microsoft')) 'korumalı ad reddi'
    Assert ((Test-CerezAlani '.claude.ai' 'Claude') -and -not (Test-CerezAlani 'claude.kotu.com' 'Claude')) 'çerez alanı'
    $r = Remove-ProgramIzi $bul 'Claude' $kokler
    Assert ($r.Silinen -eq 4 -and (Test-Path (Join-Path $iz 'Baska'))) 'yalnız izler silinir'

    $g = Join-Path $dizin 'gecici'; $dis = Join-Path $dizin 'dis'
    [void](New-Item -ItemType Directory "$g/alt", $dis -Force)
    Set-Content "$g/alt/a" 'x'; Set-Content "$dis/kalsin" 'x'
    [void](New-Item -ItemType SymbolicLink -Path "$g/bag" -Target $dis)
    $r = Clear-Gecmis @(New-Gecmis 'test' 'Icerik' $g)
    Assert ($r.Silinen -eq 1 -and @(Get-ChildItem $g).Count -eq 0) 'geçmiş silinir'
    Assert (Test-Path "$dis/kalsin") 'bağlantı hedefi korunur'
    $pl = Join-Path $dizin 'places.sqlite'
    [IO.File]::WriteAllBytes($pl, [byte[]]@())
    foreach ($q in 'CREATE TABLE moz_historyvisits(id)', 'CREATE TABLE moz_inputhistory(id)',
        'CREATE TABLE moz_places(url, foreign_count)', "INSERT INTO moz_places VALUES('gez',0),('imli',1)") {
        [void][TemizlikSqlite]::Query($pl, $q, $null)
    }
    $r = Clear-Gecmis @(New-Gecmis 'ff' 'Firefox' $pl)
    $kalan = [TemizlikSqlite]::Query($pl, 'SELECT url FROM moz_places', $null)
    Assert ($r.Hatalar.Count -eq 0 -and $kalan.Length -eq 1 -and $kalan[0][0] -eq 'imli') 'yer imi korunur'

    $sims = [pscustomobject]@{ DisplayName = 'The Sims™ 4'; Publisher = 'Electronic Arts, Inc.' }
    Assert ((Get-KayitDurumu $sims) -eq 'Silinmiş') 'silinmiş oyun bulunur'
    Assert ((Get-KayitDurumu ([pscustomobject]@{ DisplayName = 'X'; Publisher = 'Y' })) -eq 'Silinmiş') 'hayalet bulunur'
    Assert (Test-YolParcasi 'C:\EA Games\The Sims 4\Game\TS4.exe' 'The Sims™ 4') 'oyun yolu eşleşir'
    Assert (-not (Test-YolParcasi 'C:\Windows\notepad.exe' 'The Sims™ 4')) 'ilgisiz yol korunur'

    Assert ((Get-PathTemiz 'C:\a;C:\yok;C:\b' { param($y) $y -eq 'C:\yok' }) -eq 'C:\a;C:\b') 'PATH sırası korunur'

    Assert ((Get-DuvarProgrami 'v2.31|Action=Allow|App=C:\Oyun\a.exe|Name=x|' 'C:\Windows') -eq 'C:\Oyun\a.exe') 'duvar kuralı okunur'
    Assert ($null -eq (Get-DuvarProgrami 'v2.31|App=C:\WINDOWS\ehome\e.exe|' 'C:\Windows')) 'Windows kuralı atlanır'
    $script:Onbellek = @{}
    $a = @(Get-Onbellekli 'k' { ,@('h1', 'h2') }); $b = @(Get-Onbellekli 'k' { 'yok' })
    Assert ($a.Count -eq $b.Count) 'önbellek tutarlı'
    $script:Onbellek = $null

    $st = Join-Path $dizin 'steam'
    [void](New-Item -ItemType Directory "$st/steamapps", "$st/userdata/7/100", "$st/userdata/7/200" -Force)
    Set-Content "$st/steamapps/appmanifest_100.acf" '"AppState" { "name" "Eski Oyun" }'
    $si = @(Find-SteamIzi 'Eski Oyun' $st)
    Assert ($si.Count -eq 2) 'Steam izi bulunur'
    $r = Remove-ProgramIzi $si 'Eski Oyun' @()
    Assert ($r.Silinen -eq 2 -and (Test-Path "$st/userdata/7/200")) 'diğer oyun korunur'
    Assert ((Get-VdfKutuphaneleri '"path"  "D:\\Lib"') -eq 'D:\Lib') 'kütüphane okunur'
} finally { Remove-Item -LiteralPath $dizin -Recurse -Force }
if ($script:hata) { exit 1 }
