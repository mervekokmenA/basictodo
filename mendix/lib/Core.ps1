# Veri modeli, güvenlik, yedek, günlük
Set-StrictMode -Version 2.0

class KayitBulgusu {
    [ValidateSet('Anahtar','Deger')][string]$Tur
    [ValidateSet('HKLM','HKCU')][string]$Kovan
    [string]$AltAnahtar
    [string]$DegerAdi
    [string]$Kaynak
    [string[]]$EksikYollar
}

class HesapBulgusu {
    [ValidateSet('OtomatikDoldurma','KayitliGiris','Cerez','KimlikBilgisi','WindowsHesabi')][string]$Tur
    [string]$Uygulama
    [string]$Eposta
    [string]$Konum
    [string]$Tablo
    [string]$Anahtar
}

$script:VeriKlasoru = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Mendix'
$script:EpostaDeseni = '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'

# Tek tarama boyunca tekrar okumayı önler; $null iken kapalı
$script:Onbellek = $null
function Get-Onbellekli([string]$Anahtar, [scriptblock]$Is) {
    if ($null -eq $script:Onbellek) { return & $Is }
    if (-not $script:Onbellek.ContainsKey($Anahtar)) { $script:Onbellek[$Anahtar] = @(& $Is) }
    return $script:Onbellek[$Anahtar]
}

function Test-Eposta([string]$Deger) { return [bool]($Deger -match $script:EpostaDeseni) }

function Hide-Eposta([string]$Metin) {
    return [regex]::Replace($Metin, '([A-Za-z0-9._%+\-])[A-Za-z0-9._%+\-]*@', '$1***@')
}

function Write-Gunluk([string]$Mesaj, [string]$Duzey = 'BILGI') {
    try {
        if (-not (Test-Path -LiteralPath $script:VeriKlasoru)) { [void](New-Item -ItemType Directory -Path $script:VeriKlasoru -Force) }
        $satir = '{0} [{1}] {2}' -f (Get-Date -Format 's'), $Duzey, (Hide-Eposta $Mesaj)
        Add-Content -LiteralPath (Join-Path $script:VeriKlasoru 'gunluk.log') -Value $satir -Encoding UTF8
    } catch { Write-Warning "Günlük yazılamadı: $($_.Exception.Message)" }
}

function Test-Yonetici {
    $kimlik = [Security.Principal.WindowsIdentity]::GetCurrent()
    return ([Security.Principal.WindowsPrincipal]$kimlik).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

# Yedek klasörü: yalnızca geçerli kullanıcı erişir
function New-YedekKlasoru {
    $yol = Join-Path $script:VeriKlasoru ('Yedek\' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
    [void](New-Item -ItemType Directory -Path $yol -Force)
    if ($env:OS -eq 'Windows_NT') {
        & icacls.exe $yol /inheritance:r /grant:r "$([Security.Principal.WindowsIdentity]::GetCurrent().Name):(OI)(CI)F" | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Yedek klasörü korunamadı: $yol" }
    }
    return $yol
}
