// Paketli Claude Code ikilisi çalışmayan cihazlar için (ör. Android/Termux) yerel kurulum.
// `agent-office setup-claude`: önce Claude Code'un EN SON sürümü kurulur ve çalışıp çalışmadığına bakılır;
// çalışmıyorsa (ör. Termux: yeni sürümler yalnızca glibc/musl ikilisi) düz JavaScript olarak gelen son sürüm (2.1.112) kurulur.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { home } from './store.js'

export const JS_VERSION = '2.1.112' // yerel ikili kullanmayan son sürüm (2.1.113'ten itibaren yalnızca native)
export const localDir = () => path.join(home(), 'claude-local')
const legacyDir = () => path.join(home(), 'claude-js') // önceki sürümün kurulum yeri
const pkgRoot = dir => path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code')
export const isAndroid = () => process.platform === 'android' || !!process.env.TERMUX_VERSION || /com\.termux/.test(process.env.PREFIX ?? '')

// Kurulu yerel Claude Code: { path, kind: 'native' | 'js' } ya da null
export function localClaude() {
  for (const dir of [localDir(), legacyDir()]) {
    const js = path.join(pkgRoot(dir), 'cli.js')
    if (fs.existsSync(js)) return { path: js, kind: 'js' }
    const bin = path.join(pkgRoot(dir), 'bin', process.platform === 'win32' ? 'claude.exe' : 'claude.exe')
    if (fs.existsSync(bin)) return { path: bin, kind: 'native' }
  }
  return null
}

// Yerel CLI ile çalışırken ortam: kendini güncellemesin (güncelleme `agent-office setup-claude` ile); Android'de sistemdeki ripgrep
export function localEnv() {
  return { ...process.env, DISABLE_AUTOUPDATER: '1', ...(isAndroid() ? { USE_BUILTIN_RIPGREP: '0' } : {}) }
}

// Komutu/argümanları döndürür (JS ise node ile çalıştırılır)
export const spawnArgs = (p, args = []) => (p.endsWith('.js') ? { cmd: process.execPath, args: [p, ...args] } : { cmd: p, args })

export function version(p) {
  const { cmd, args } = spawnArgs(p, ['--version'])
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 30000, env: localEnv() })
  return r.status === 0 ? String(r.stdout).trim() : null
}

function fresh() {
  fs.rmSync(localDir(), { recursive: true, force: true })
  fs.mkdirSync(localDir(), { recursive: true })
  fs.writeFileSync(path.join(localDir(), 'package.json'), JSON.stringify({ name: 'agent-office-claude-local', private: true }))
}
const npm = (args, stdio) => spawnSync('npm', ['install', ...args, '--no-audit', '--no-fund'], { cwd: localDir(), stdio })

// mode: 'auto' (önce en son, olmazsa JS), 'latest' (yalnızca en son), 'js' (yalnızca uyumlu JS sürümü)
// Dönüş: { ok, kind, version, note }
export function installClaude({ mode = 'auto', stdio = 'inherit' } = {}) {
  if (mode !== 'js') {
    fresh()
    const r = npm(['@anthropic-ai/claude-code@latest'], stdio)
    const c = localClaude()
    const v = r.status === 0 && c ? version(c.path) : null
    if (v) return { ok: true, kind: c.kind, version: v }
    if (mode === 'latest') return { ok: false, note: 'En son sürüm bu cihazda kurulamadı ya da başlamıyor (yerel ikili uyumsuz olabilir).' }
  }
  fresh()
  const r = npm([`@anthropic-ai/claude-code@${JS_VERSION}`, '--ignore-scripts'], stdio)
  const c = localClaude()
  const v = r.status === 0 && c ? version(c.path) : null
  return v ? { ok: true, kind: c.kind, version: v, note: mode === 'auto' ? `En son sürüm bu cihazda çalışmadı; uyumlu ${JS_VERSION} kuruldu.` : undefined } : { ok: false, note: 'Kurulum başarısız (npm/ağ hatası).' }
}
