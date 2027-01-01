# Microsoft Edge kaldırma (WebView2 korunur)
function Get-EdgeKurulum {
    foreach ($kok in ${env:ProgramFiles(x86)}, $env:ProgramFiles) {
        if (-not $kok) { continue }
        Get-ChildItem -Path "$kok\Microsoft\Edge\Application\*\Installer\setup.exe" -ErrorAction SilentlyContinue
    }
}

function Test-EdgeKurulu {
    foreach ($kok in ${env:ProgramFiles(x86)}, $env:ProgramFiles) {
        if ($kok -and (Test-Path -LiteralPath "$kok\Microsoft\Edge\Application\msedge.exe")) { return $true }
    }
    return $false
}

function Set-HklmDword([string]$AltAnahtar, [string]$Ad, [int]$Deger) {
    $taban = [Microsoft.Win32.RegistryKey]::OpenBaseKey('LocalMachine', 'Registry32')
    try {
        $k = $taban.CreateSubKey($AltAnahtar)
        try { $k.SetValue($Ad, $Deger, 'DWord') } finally { $k.Close() }
    } finally { $taban.Close() }
}

function Remove-Edge {
    if (-not (Test-Yonetici)) { throw 'Yönetici yetkisi gerekli.' }
    if (-not (Test-EdgeKurulu)) { return 'Edge zaten kurulu değil.' }
    $kurulum = Get-EdgeKurulum | Sort-Object { [version]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
    if (-not $kurulum) { throw 'Edge kurulum dosyası bulunamadı.' }
    $imza = Get-AuthenticodeSignature -LiteralPath $kurulum.FullName
    if ($imza.Status -ne 'Valid' -or $imza.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') {
        throw 'Kurulum dosyasının imzası geçersiz.'
    }
    Get-Process -Name msedge -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Set-HklmDword 'SOFTWARE\Microsoft\EdgeUpdateDev' 'AllowUninstall' 1

    # Yeni sürümler bu dosyayı arar; geçici oluşturulur
    $sahte = "$env:SystemRoot\SystemApps\Microsoft.MicrosoftEdge_8wekyb3d8bbwe\MicrosoftEdge.exe"
    $olusturuldu = $false
    try {
        if (-not (Test-Path -LiteralPath $sahte)) {
            [void](New-Item -ItemType File -Path $sahte -Force -ErrorAction Stop)
            $olusturuldu = $true
        }
    } catch { Write-Gunluk "Geçici dosya oluşturulamadı: $($_.Exception.Message)" 'UYARI' }

    try {
        $p = Start-Process -FilePath $kurulum.FullName -Wait -PassThru -ArgumentList '--uninstall --system-level --verbose-logging --force-uninstall'
        Write-Gunluk "Edge kaldırıcı çıkış kodu: $($p.ExitCode)"
    } finally {
        if ($olusturuldu) { Remove-Item -LiteralPath $sahte -Force -ErrorAction SilentlyContinue }
    }
    Start-Sleep -Seconds 3
    if (Test-EdgeKurulu) { throw "Windows kaldırmayı engelledi (kod $($p.ExitCode))." }

    Set-HklmDword 'SOFTWARE\Microsoft\EdgeUpdate' 'DoNotUpdateToEdgeWithChromium' 1
    Set-HklmDword 'SOFTWARE\Policies\Microsoft\EdgeUpdate' 'Install{56EB18F8-B008-4CBD-B6D2-8C97FE7E9062}' 0
    foreach ($k in "$env:PUBLIC\Desktop\Microsoft Edge.lnk", "$([Environment]::GetFolderPath('Desktop'))\Microsoft Edge.lnk",
        "$env:ProgramData\Microsoft\Windows\Start Menu\Programs\Microsoft Edge.lnk") {
        if (Test-Path -LiteralPath $k) { Remove-Item -LiteralPath $k -Force -ErrorAction SilentlyContinue }
    }
    return 'Edge kaldırıldı.'
}
