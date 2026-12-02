#!/usr/bin/env node
// agent-office start | stop | status | open | list | rename <id|ad> <yeni ad> [rol] | reset <id|ad>
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AGENTS } from '../public/agents-data.js'
import { home, readOverrides, writeOverrides, sanitize } from '../lib/store.js'
import { buildId } from '../lib/build.js'
import { localClaude, localEnv, installClaude, isAndroid, version, spawnArgs, JS_VERSION } from '../lib/claude-local.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.PORT || 3000)
const url = `http://localhost:${port}`
const [cmd = 'start', ...args] = process.argv.slice(2)
if (args.includes('--sim')) process.env.AGENT_OFFICE_SIM = '1' // gerçek agent çalıştırma, yalnızca simülasyon

// Çalışan ofisin bilgisi ({ sim }) ya da null
const ping = async () => {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(800) })
    const j = await r.json()
    return j?.app === 'agent-office' ? j : null
  } catch { return null }
}
const legacyPidFile = () => path.join(home(), 'pid') // eski sürümler tek `pid` dosyası yazardı
const pidFile = () => path.join(home(), `pid-${port}`) // port başına ayrı: başka porttaki ofis yanlışlıkla kapatılmaz
const sleep = ms => new Promise(r => setTimeout(r, ms))

// Çalışan ofisi durdur (yalnızca gerçekten server.js olan süreci). true: durdu ya da zaten yoktu
async function stopServer() {
  let pid = 0
  for (const f of [pidFile(), legacyPidFile()]) { try { pid = Number(fs.readFileSync(f, 'utf8')); if (pid) break } catch {} }
  const alive = await ping()
  let ours = !!pid && !!alive
  if (ours && fs.existsSync(`/proc/${pid}/cmdline`)) { try { ours = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('server.js') } catch { ours = false } }
  if (!alive) { for (const f of [pidFile(), legacyPidFile()]) try { fs.rmSync(f, { force: true }) } catch {}; return true }
  if (!ours) return false
  try { process.kill(pid, 'SIGTERM') } catch { return false }
  for (let i = 0; i < 25 && (await ping()); i++) await sleep(200)
  for (const f of [pidFile(), legacyPidFile()]) try { fs.rmSync(f, { force: true }) } catch {}
  return !(await ping())
}

function find(key) {
  const k = key.toLocaleLowerCase('tr')
  const ov = readOverrides()
  const hit = AGENTS.filter(a => a.id === key || (ov[a.id]?.name ?? a.name).toLocaleLowerCase('tr') === k)
  if (hit.length !== 1) { console.error(hit.length ? `"${key}" birden fazla ajanla eşleşti, kimliği kullanın (agent-office list)` : `"${key}" adlı ajan yok (agent-office list)`); process.exit(1) }
  return hit[0]
}

async function start({ open = true } = {}) {
  if (!fs.existsSync(path.join(root, 'node_modules/express'))) {
    console.log('Bağımlılıklar kuruluyor…')
    const r = spawnSync('npm', ['install', '--omit=dev', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit' })
    if (r.status !== 0) { console.error('npm install başarısız'); process.exit(1) }
  }
  let running = await ping()
  // Çalışan sunucu eski kodla başlamışsa (git pull sonrası) yeniden başlat: yoksa düzeltmeler devreye girmez
  if (running && running.build !== buildId()) {
    console.log('Çalışan ofis eski sürüm; yeniden başlatılıyor…')
    if (!(await stopServer())) { console.error(`Eski ofis kapatılamadı. Elle durdurun: pkill -f "node .*server.js"  (sonra: agent-office)`); process.exit(1) }
    running = null
  }
  if (running) {
    if (args.includes('--sim') && !running.sim) console.log('Uyarı: çalışan ofis simülasyon modunda DEĞİL (gerçek agent çalıştırır). Simülasyon için önce: agent-office stop')
    else if (!args.includes('--sim') && running.sim) console.log('Uyarı: çalışan ofis simülasyon modunda (gerçek agent çalışmaz). Gerçek mod için: agent-office stop && agent-office start')
  } else {
    fs.mkdirSync(home(), { recursive: true })
    const log = fs.openSync(path.join(home(), 'server.log'), 'a')
    const child = spawn(process.execPath, [path.join(root, 'server.js')], { cwd: root, detached: true, stdio: ['ignore', log, log], env: process.env })
    child.unref()
    fs.writeFileSync(pidFile(), String(child.pid))
    for (let i = 0; i < 25 && !(await ping()); i++) await sleep(200)
    if (!(await ping())) { try { fs.rmSync(pidFile(), { force: true }) } catch {}; console.error(`Sunucu açılmadı. Günlük: ${path.join(home(), 'server.log')} (port ${port} başka bir uygulamada olabilir; PORT=3001 agent-office deneyin)`); process.exit(1) }
  }
  console.log(`Agent Ofisi çalışıyor: ${url}`)
  if (isAndroid()) console.log('Termux: görevler sürerken Android uygulamayı uyutmasın diye `termux-wake-lock` çalıştırın ve Termux\'u kapatmayın. Tarayıcıda adresi açın.')
  if (open && !process.env.AGENT_OFFICE_NO_OPEN && !process.env.SSH_CONNECTION) {
    const opener = process.platform === 'darwin' ? ['open'] : isAndroid() ? ['termux-open-url'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open']
    try { spawn(opener[0], [...opener.slice(1), url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref() } catch {}
  }
}

if (cmd === 'run') {
  // Ön planda çalıştır (Ctrl+C ile durur): Termux/proot gibi arka plan süreçlerinin ölebildiği yerler için
  if (!fs.existsSync(path.join(root, 'node_modules/express'))) spawnSync('npm', ['install', '--omit=dev', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit' })
  const cur = await ping()
  if (cur && cur.build !== buildId()) { console.log('Çalışan ofis eski sürüm; yeniden başlatılıyor…'); if (!(await stopServer())) { console.error('Eski ofis kapatılamadı: pkill -f "node .*server.js"'); process.exit(1) } }
  else if (cur) { console.log(`Agent Ofisi zaten çalışıyor: ${url}`); process.exit(0) }
  console.log(`Agent Ofisi: ${url}  (durdurmak için Ctrl+C)`)
  const r = spawnSync(process.execPath, [path.join(root, 'server.js')], { cwd: root, stdio: 'inherit', env: process.env })
  process.exit(r.status ?? 0)
} else if (cmd === 'start' || cmd === 'open') await start({ open: !args.includes('--no-open') })
else if (cmd === 'status') { const s = await ping(); console.log(s ? `çalışıyor: ${url}${s.sim ? ' (simülasyon)' : ''}` : 'çalışmıyor') }
else if (cmd === 'stop') {
  const alive = await ping()
  const ok = await stopServer()
  console.log(!alive ? 'çalışan ofis bulunamadı' : ok ? 'durduruldu' : `Ofis çalışıyor ama bu komutla başlatılmamış; elle durdurun (port ${port})`)
} else if (cmd === 'list') {
  const ov = readOverrides()
  for (const a of AGENTS) { const o = ov[a.id] ?? {}; console.log(`${a.id.padEnd(12)} ${(o.name ?? a.name).padEnd(14)} ${o.role ?? a.role}${o.name || o.role ? '  (değiştirilmiş)' : ''}`) }
} else if (cmd === 'rename') {
  const [key, name, ...role] = args
  if (!key || !name) { console.error('kullanım: agent-office rename <id|ad> "<yeni ad>" ["<yeni rol>"]'); process.exit(1) }
  const a = find(key)
  const patch = sanitize({ name, role: role.join(' ') })
  if (!patch.name) { console.error('geçerli bir ad girin'); process.exit(1) }
  const all = readOverrides()
  all[a.id] = { ...all[a.id], ...patch }
  writeOverrides(all)
  console.log(`${a.id}: ${patch.name}${patch.role ? ' · ' + patch.role : ''} (açık sayfayı yenileyin)`)
} else if (cmd === 'reset') {
  const a = find(args[0] ?? '')
  const all = readOverrides(); delete all[a.id]; writeOverrides(all)
  console.log(`${a.id}: varsayılana döndü`)
} else if (cmd === 'setup-claude') {
  // agent-office setup-claude [--latest | --js]: varsayılan önce en son sürüm, çalışmazsa uyumlu JS sürümü
  const mode = args.includes('--js') ? 'js' : args.includes('--latest') ? 'latest' : 'auto'
  console.log(mode === 'js' ? `Uyumlu Claude Code ${JS_VERSION} (düz JavaScript) kuruluyor…` : 'Claude Code en son sürüm kuruluyor…')
  const r = installClaude({ mode })
  if (!r.ok) { console.error(r.note ?? 'Kurulum başarısız'); process.exit(1) }
  if (r.note) console.log(r.note)
  console.log(`Kuruldu: ${r.version} (${r.kind === 'js' ? 'JavaScript' : 'yerel ikili'})\nGiriş için:  agent-office claude   (açılan ekranda /login)`)
} else if (cmd === 'claude') {
  // Claude Code'u doğrudan çalıştır (giriş için). Yerel kurulum varsa onu, yoksa PATH'teki `claude`'u kullanır.
  const loc = localClaude()
  const { cmd: c, args: a } = loc ? spawnArgs(loc.path, args) : { cmd: 'claude', args }
  const r = spawnSync(c, a, { stdio: 'inherit', env: loc ? localEnv() : process.env })
  if (r.error) { console.error(r.error.code === 'ENOENT' ? 'Claude Code bulunamadı; önce: agent-office setup-claude (ya da `claude` komutunu kurun)' : `claude çalıştırılamadı: ${r.error.message}`); process.exit(1) }
  if (r.signal) process.kill(process.pid, r.signal)
  process.exit(r.status ?? 1)
} else if (cmd === 'doctor') {
  const sdkNative = fs.readdirSync(path.join(root, 'node_modules/@anthropic-ai')).some(d => d.startsWith('claude-agent-sdk-'))
  const sys = spawnSync('claude', ['--version'], { encoding: 'utf8' })
  const loc = localClaude()
  console.log(`platform: ${process.platform}/${process.arch}${isAndroid() ? ' (Android/Termux)' : ''}  node: ${process.version}`)
  console.log(`paketli SDK ikilisi: ${sdkNative ? 'var' : 'yok'}`)
  console.log(`sistemdeki claude: ${sys.status === 0 ? String(sys.stdout).trim() : 'yok ya da çalışmıyor'}`)
  console.log(`yerel Claude Code: ${loc ? `${version(loc.path) ?? 'kurulu ama çalışmıyor'} (${loc.kind === 'js' ? 'JavaScript' : 'yerel ikili'})` : 'kurulu değil (agent-office setup-claude)'}`)
  if (!sdkNative && !loc && sys.status !== 0) console.log('→ Gerçek agent için: agent-office setup-claude  (sonra: agent-office claude → /login)')
} else {
  console.log('kullanım: agent-office [start|run|stop|status|list|rename <id|ad> "<ad>" ["<rol>"]|reset <id|ad>|setup-claude [--latest|--js]|claude|doctor]')
}
