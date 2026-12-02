#!/usr/bin/env bash
# Agent Ofisi kurulumu: bağımlılıklar + `agent-office` komutu + her sohbette /ofis komutu
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then echo "Node.js 18+ gerekli: https://nodejs.org" >&2; exit 1; fi
if [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then echo "Node.js 18 veya üstü gerekli (şu an $(node -v))" >&2; exit 1; fi

echo "→ Bağımlılıklar kuruluyor"
npm install --omit=dev --no-audit --no-fund

echo "→ 'agent-office' komutu bağlanıyor"
if npm link --no-audit --no-fund >/dev/null 2>&1; then
  echo "  tamam: agent-office"
else
  echo "  npm link izin istedi; komut yerine şunu kullanın: node $(pwd)/bin/agent-office.js"
fi

if [ "$(uname -o 2>/dev/null)" = "Android" ] || [ -n "${TERMUX_VERSION:-}" ]; then
  echo "→ Android/Termux algılandı: Claude Code kuruluyor (önce en son sürüm, çalışmazsa uyumlu sürüm)"
  CLAUDE_FAIL=0
  node bin/agent-office.js setup-claude || CLAUDE_FAIL=1
  [ "$CLAUDE_FAIL" = 1 ] && echo "  Dikkat: Claude Code kurulamadı; gerçek agent için sonra: agent-office setup-claude"
  echo "  İpucu: görevler sürerken Android uygulamayı uyutmasın: pkg install termux-api && termux-wake-lock"
  command -v rg >/dev/null 2>&1 || echo "  ipucu: Grep aracı için  pkg install ripgrep"
fi

echo "→ Claude Code için /ofis komutu ekleniyor"
mkdir -p "$HOME/.claude/commands"
cat > "$HOME/.claude/commands/ofis.md" <<CMD
---
description: Agent Ofisi'ni başlat (3D ofis, localhost)
---
Agent Ofisi'ni başlat: \`node "$(pwd)/bin/agent-office.js" start --no-open\` komutunu çalıştır ve çıktıdaki adresi kullanıcıya ver.
Bu oturum bulutta çalışıyorsa adres kullanıcının bilgisayarında açılmaz; kullanıcıya deponun kendi bilgisayarında \`./install.sh && agent-office\` ile kurulacağını söyle.
Ajan adını değiştirmek için: \`node "$(pwd)/bin/agent-office.js" rename <id|ad> "<yeni ad>" ["<rol>"]\` (liste: \`... list\`).
CMD

echo
echo "Hazır. Başlatmak için:  agent-office   (ya da Claude Code'da /ofis)"
