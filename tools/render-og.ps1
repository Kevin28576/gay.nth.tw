# 用無頭 Edge 把 tools/og-score.html 輸出成 public/og/0.jpg ~ 100.jpg
# 用法：pwsh tools/render-og.ps1            （全部）
#       pwsh tools/render-og.ps1 -Only 0,50,99  （指定分數）
param([int[]]$Only = (0..100))

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$template = (Join-Path $PSScriptRoot 'og-score.html') -replace '\\', '/'
$outDir = Join-Path $root 'public\og'
$tmp = Join-Path ([IO.Path]::GetTempPath()) 'gay-og-render'
New-Item -ItemType Directory -Force $outDir, $tmp | Out-Null

$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { throw '找不到 Edge 或 Chrome' }

Add-Type -AssemblyName System.Drawing
$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]86)

# 評語從 lib/copy.js 取得，確保和伺服器完全一致
$copy = (Join-Path $root 'lib\copy.js') -replace '\\', '/'
$comments = node --input-type=module -e "import('file:///$copy').then(m => console.log(JSON.stringify(Array.from({ length: 101 }, (_, s) => m.commentFor(s)))))" | ConvertFrom-Json
if ($comments.Count -ne 101) { throw '讀不到 lib/copy.js 的評語' }

foreach ($s in $Only) {
  $c = [uri]::EscapeDataString($comments[$s])
  $png = Join-Path $tmp "$s.png"
  $args = @(
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=1200,630', "--user-data-dir=$tmp\profile", '--virtual-time-budget=1500',
    "--screenshot=$png", "file:///$template`?s=$s&c=$c"
  )
  Start-Process -FilePath $browser -ArgumentList $args -Wait -NoNewWindow -RedirectStandardError "$tmp\err.log"
  $img = [System.Drawing.Image]::FromFile($png)
  $img.Save((Join-Path $outDir "$s.jpg"), $jpeg, $params)
  $img.Dispose()
  Remove-Item $png
  Write-Host "og/$s.jpg"
}
