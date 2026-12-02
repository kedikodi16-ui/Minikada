#!/data/data/com.termux/files/usr/bin/bash
# Termux'ta Claude Code'un EN SON sürümünü kullanmak için: Termux içinde bir Ubuntu (glibc) ortamı kurar,
# ofisi ve Claude Code'u orada çalıştırır. (Yeni Claude Code sürümleri Termux'un kendi ortamında çalışmaz.)
# Kullanım (Termux'ta):  bash scripts/termux-proot.sh
set -euo pipefail

echo "→ proot-distro ve git kuruluyor"
pkg update -y
pkg install -y proot-distro git

echo "→ Ubuntu ortamı kuruluyor (zaten varsa atlanır)"
proot-distro install ubuntu 2>&1 | tail -2 || true

echo "→ Ubuntu içinde Node 22, ripgrep ve Agent Ofisi kuruluyor"
proot-distro login ubuntu -- bash -lc '
set -e
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl git ca-certificates ripgrep
if ! command -v node >/dev/null 2>&1 || [ "$(node -p "process.versions.node.split(\".\")[0]")" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
cd "$HOME"
if [ -d agent-office/.git ]; then git -C agent-office pull -q || true; else git clone -b agent-office https://github.com/kedikodi16-ui/Minikada.git agent-office; fi
cd agent-office
./install.sh
'

echo "→ Termux için 'agent-office' kısayolu ekleniyor"
cat > "$PREFIX/bin/agent-office" <<'SHIM'
#!/data/data/com.termux/files/usr/bin/bash
# Komutları Ubuntu ortamındaki agent-office'e iletir. Arka plan süreçleri proot kapanınca ölebileceği için
# "agent-office" / "start" ön planda çalışır (bu terminal açık kaldıkça ofis çalışır).
cmd="${1:-run}"; [ "$cmd" = start ] && cmd=run
[ $# -gt 0 ] && shift
exec proot-distro login ubuntu -- bash -lc "agent-office $cmd $(printf '%q ' "$@")"
SHIM
chmod +x "$PREFIX/bin/agent-office"

cat <<'MSG'

Hazır. Sırayla:
  1) agent-office claude          # açılan ekranda /login ile giriş yapın, sonra çıkın
  2) termux-wake-lock             # (isteğe bağlı) Android'in Termux'u uykuya almasını engeller
  3) agent-office                 # ofis çalışır; bu terminal AÇIK kalsın
  4) Tarayıcıda:  http://localhost:3000
Sürüm kontrolü: agent-office doctor
MSG
