# Locks the photos for "A Cozy Place for Nana" with a 6-digit passcode.
# PBKDF2-SHA256 (310000) -> AES-256-CBC + HMAC-SHA256, the same as special-for-nana.
#
#   1. Put the photos in ..\photos named 1.jpg, 2.jpg, 3.jpg ... (that folder is git-ignored)
#   2. Run:  powershell -ExecutionPolicy Bypass -File tools\lock-photos.ps1
#      It asks for the passcode twice (typing is hidden).
#   3. The encrypted photos land in ..\locked\ (safe to push); the originals never leave this computer.
param(
  [string]$Pin,
  [string]$From = (Join-Path $PSScriptRoot '..\photos'),
  [string]$To = (Join-Path $PSScriptRoot '..\locked'),
  [string]$Salt = 'Ww9l4C3j7gx6bEPrlBYbsQ==',   # must match SALT in index.html
  [int]$Iter = 310000                            # must match ITER in index.html
)
$ErrorActionPreference = 'Stop'
function Read-Pin([string]$prompt) {
  $sec = Read-Host -AsSecureString $prompt
  [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
}
if (-not $Pin) {
  $Pin = Read-Pin 'Choose the 6-digit passcode (hidden)'
  if ($Pin -notmatch '^\d{6}$') { Write-Host 'The passcode must be exactly 6 digits. Nothing was changed.' -ForegroundColor Red; exit 1 }
  if ((Read-Pin 'Type it again') -ne $Pin) { Write-Host 'The two passcodes did not match. Nothing was changed.' -ForegroundColor Red; exit 1 }
}

$kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($Pin, [Convert]::FromBase64String($Salt), $Iter, [Security.Cryptography.HashAlgorithmName]::SHA256)
$bits = $kdf.GetBytes(64)
$aesKey = [byte[]]$bits[0..31]; $macKey = [byte[]]$bits[32..63]

function Protect-Bytes([byte[]]$plain) {
  $aes = [Security.Cryptography.Aes]::Create()
  $aes.Mode = 'CBC'; $aes.Padding = 'PKCS7'; $aes.Key = $aesKey; $aes.GenerateIV()
  $ct = $aes.CreateEncryptor().TransformFinalBlock($plain, 0, $plain.Length)
  $body = [byte[]]($aes.IV + $ct)
  $tag = (New-Object Security.Cryptography.HMACSHA256(,$macKey)).ComputeHash($body)
  return [byte[]]($body + $tag)
}

$files = Get-ChildItem $From -File | Where-Object { $_.BaseName -match '^\d+$' -and $_.Extension -match '^\.jpe?g$' } | Sort-Object { [int]$_.BaseName }
if (-not $files) { throw "No photos named 1.jpg, 2.jpg ... found in $From" }
for ($i = 0; $i -lt $files.Count; $i++) {
  if ([int]$files[$i].BaseName -ne $i + 1) { throw "Photos must be numbered 1..N with no gaps (missing $($i + 1).jpg)" }
}
if (Test-Path $To) { Get-ChildItem $To -Filter *.enc | Remove-Item }
New-Item -ItemType Directory -Force $To | Out-Null
foreach ($f in $files) {
  [IO.File]::WriteAllBytes((Join-Path $To ($f.BaseName + '.enc')), (Protect-Bytes ([IO.File]::ReadAllBytes($f.FullName))))
}
[IO.File]::WriteAllText((Join-Path $To 'manifest.json'), "{ `"count`": $($files.Count) }")
Write-Host "Locked $($files.Count) photo(s) into $To" -ForegroundColor Green
