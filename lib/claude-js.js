// Yerel (native) Claude Code ikilisinin çalışmadığı cihazlar için (ör. Android/Termux):
// düz JavaScript olarak gelen son sürüm (2.1.112) ~/.agent-office/claude-js içine kurulur ve `node cli.js` ile çalıştırılır.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { home } from './store.js'

export const JS_VERSION = '2.1.112' // yerel ikili kullanmayan son sürüm (2.1.113'ten itibaren yalnızca native)
export const jsDir = () => path.join(home(), 'claude-js')
export const jsCli = () => path.join(jsDir(), 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js')
export const hasJsCli = () => fs.existsSync(jsCli())
export const isAndroid = () => process.platform === 'android' || !!process.env.TERMUX_VERSION || /com\.termux/.test(process.env.PREFIX ?? '')

export function installJsCli({ stdio = 'inherit' } = {}) {
  fs.mkdirSync(jsDir(), { recursive: true })
  const pkg = path.join(jsDir(), 'package.json')
  if (!fs.existsSync(pkg)) fs.writeFileSync(pkg, JSON.stringify({ name: 'agent-office-claude-js', private: true }))
  const r = spawnSync('npm', ['install', `@anthropic-ai/claude-code@${JS_VERSION}`, '--no-audit', '--no-fund', '--ignore-scripts'], { cwd: jsDir(), stdio })
  return r.status === 0 && hasJsCli()
}

// Bu CLI ile çalışırken kullanılacak ortam: kendini yerel sürüme güncellemesin; Android'de sistemdeki ripgrep'i kullan
export function jsEnv() {
  return { ...process.env, DISABLE_AUTOUPDATER: '1', ...(isAndroid() ? { USE_BUILTIN_RIPGREP: '0' } : {}) }
}

export function version(cmdPath) {
  const isJs = cmdPath.endsWith('.js')
  const r = spawnSync(isJs ? process.execPath : cmdPath, isJs ? [cmdPath, '--version'] : ['--version'], { encoding: 'utf8', timeout: 20000, env: isJs ? jsEnv() : process.env })
  return r.status === 0 ? String(r.stdout).trim() : null
}
