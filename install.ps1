# Agent Ofisi kurulumu (Windows / PowerShell): bağımlılıklar + `agent-office` komutu + Claude Code için /ofis komutu
# Kullanım:  powershell -ExecutionPolicy Bypass -File .\install.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Error 'Node.js 18+ gerekli: https://nodejs.org'; exit 1 }
$major = [int](node -p 'process.versions.node.split(".")[0]')
if ($major -lt 18) { Write-Error "Node.js 18 veya üstü gerekli (şu an $(node -v))"; exit 1 }

Write-Host '→ Bağımlılıklar kuruluyor'
npm install --omit=dev --no-audit --no-fund

Write-Host "→ 'agent-office' komutu bağlanıyor"
try { npm link --no-audit --no-fund | Out-Null; Write-Host '  tamam: agent-office' }
catch { Write-Host "  npm link olmadı; komut yerine şunu kullanın: node $PSScriptRoot\bin\agent-office.js" }

Write-Host "→ Claude Code için /ofis komutu ekleniyor"
$dir = Join-Path $env:USERPROFILE '.claude\commands'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$cli = (Join-Path $PSScriptRoot 'bin\agent-office.js')
@"
---
description: Agent Ofisi'ni başlat (3D ofis, localhost)
---
Agent Ofisi'ni başlat: ``node "$cli" start --no-open`` komutunu çalıştır ve çıktıdaki adresi kullanıcıya ver.
Bu oturum bulutta çalışıyorsa adres kullanıcının bilgisayarında açılmaz.
"@ | Set-Content -Encoding UTF8 (Join-Path $dir 'ofis.md')

Write-Host ''
Write-Host 'Hazır. Başlatmak için:  agent-office   (ya da:  node bin\agent-office.js)  →  http://localhost:3000'
