// Ajan çalıştırıcı: gerçek mod (Claude Agent SDK) ya da simülasyon.
// Yetkiler normal alt agentlardaki gibi: araç başına Kapalı / Sor / İzinli.
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { AGENTS, TOOL_LIST } from '../public/agents-data.js'
import { home, readOverrides, effectivePerms } from './store.js'
import { localClaude, localEnv } from './claude-local.js'

const MAX_RUNNING = 5
const LOG_KEEP = 300
const PERMISSION_TIMEOUT_MS = 5 * 60 * 1000
const short = (s, n = 160) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s }

function summarize(tool, input = {}) {
  switch (tool) {
    case 'Bash': return short(input.command, 200)
    case 'Read': case 'Edit': case 'Write': case 'NotebookEdit': return short(input.file_path ?? input.path, 200)
    case 'WebFetch': return short(input.url, 200)
    case 'WebSearch': return short(input.query, 200)
    case 'Grep': case 'Glob': return short(input.pattern, 200)
    default: return short(JSON.stringify(input), 200)
  }
}

// İzin sorusunda gösterilen metin: kısaltma/boşluk daraltma YOK (kullanıcı gerçekte çalışacak olanı görmeli).
// Çok uzunsa kesilmiş sayılır ve istek otomatik reddedilir.
const PERM_MAX = 8000
function permSummary(tool, input = {}) {
  const cut = (s, n = PERM_MAX) => { s = String(s ?? ''); return s.length > n ? { text: s.slice(0, n) + `\n… [${s.length - n} karakter daha]`, truncated: true } : { text: s, truncated: false } }
  if (tool === 'Bash') return cut(input.command)
  if (tool === 'Write') { const c = cut(input.content, 1500); return { text: `${input.file_path ?? ''}\n--- içerik (${String(input.content ?? '').length} karakter) ---\n${c.text}`, truncated: false } }
  if (tool === 'Edit') { const a = cut(input.old_string, 800), b = cut(input.new_string, 800); return { text: `${input.file_path ?? ''}\n--- eski ---\n${a.text}\n--- yeni ---\n${b.text}`, truncated: false } }
  if (['Read', 'WebFetch', 'WebSearch', 'Grep', 'Glob', 'NotebookEdit'].includes(tool)) return cut(summarize(tool, input), 1000)
  return cut(JSON.stringify(input), 2000)
}

// Sistemde kurulu `claude` komutu (paketli ikili bu platformda yoksa — örn. android-arm64 — onu kullanırız)
function findClaude() {
  const env = process.env.AGENT_OFFICE_CLAUDE || process.env.CLAUDE_CODE_PATH
  if (env) return fs.existsSync(env) ? env : null
  const names = process.platform === 'win32' ? ['claude.exe', 'claude'] : ['claude']
  for (const dir of (process.env.PATH ?? '').split(path.delimiter).filter(Boolean)) {
    for (const n of names) {
      const p = path.join(dir, n)
      try { fs.accessSync(p, fs.constants.X_OK); if (fs.statSync(p).isFile()) return p } catch {}
    }
  }
  return null
}
// Agent SDK, uzantısı .js/.mjs olmayan her dosyayı (".cjs" ve uzantısız dahil) "yerel ikili" sayıp doğrudan çalıştırır.
// Termux'ta `claude` ise bir Node sarmalayıcısıdır (@xurxuo/claude-code-termux: cli-wrapper.cjs → grun ile glibc ikilisi) ve
// shebang'i (#!/usr/bin/env node) doğrudan çalıştırmada başarısız olabilir. Bu yüzden komutu kendimiz başlatırız:
// betikse `node betik` ile, gerçek ikiliyse doğrudan. Dönüş: SDK'nın spawnClaudeCodeProcess seçeneği.
export function makeSpawner(claudePath, extraEnv = {}) {
  let real = claudePath
  try { real = fs.realpathSync(claudePath) } catch {}
  const viaNode = () => {
    if (/\.(c|m)?js$/.test(real)) return true
    try { const fd = fs.openSync(real, 'r'); const b = Buffer.alloc(120); const n = fs.readSync(fd, b, 0, 120, 0); fs.closeSync(fd); const head = b.toString('utf8', 0, n).split('\n')[0]; return head.startsWith('#!') && /\bnode\b/.test(head) } catch { return false }
  }
  let tail = ''
  const fn = ({ command, args, cwd, env, signal }) => {
    let cmd = command, a = args
    if (args[0] === claudePath || args[0] === real) { /* SDK zaten node + betik verdi */ }
    else if (viaNode()) { cmd = process.execPath; a = [real, ...args] }
    else cmd = real
    // Sarmalayıcının günlük güncelleme denetimi akışı bozmasın / görev sırasında npm çalıştırmasın
    const child = spawn(cmd, a, { cwd, env: { ...env, CLAUDE_CODE_TERMUX_NO_AUTO_UPDATE: '1', ...extraEnv }, stdio: ['pipe', 'pipe', 'pipe'], signal })
    child.stderr?.on('data', d => { tail = (tail + d).slice(-600) })
    return child
  }
  fn.stderrTail = () => tail.trim()
  return fn
}
const NO_NATIVE = /Native CLI binary .*not found/i
const LAUNCH_FAIL = /failed to launch|ENOEXEC|EACCES|spawn .*ENOENT/i

function resolveCwd(cwd) {
  let dir = cwd?.trim() ? cwd.trim() : path.join(home(), 'work')
  if (dir === '~' || dir.startsWith('~/')) dir = path.join(os.homedir(), dir.slice(1))
  dir = path.resolve(dir)
  if (!cwd?.trim()) fs.mkdirSync(dir, { recursive: true })
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`Çalışma klasörü yok: ${dir}`)
  return dir
}

export function createRunner({ broadcast, sim = false }) {
  const state = new Map() // agentId -> { state, log, result, abort, perms: Map<id, resolve> }
  let running = 0
  const get = id => { if (!state.has(id)) state.set(id, { state: 'idle', log: [], result: null, abort: null, pending: new Map() }); return state.get(id) }

  function emit(id, event) {
    const st = get(id)
    if (event.type === 'log') { st.log.push({ kind: event.kind, text: event.text, at: event.at }); if (st.log.length > LOG_KEEP) st.log.shift() }
    broadcast({ ...event, agentId: id })
  }
  const log = (id, kind, text) => emit(id, { type: 'log', kind, text: short(text, 400), at: Date.now() })
  function setState(id, s) { get(id).state = s; emit(id, { type: 'status', state: s }) }

  // Kullanıcıya sor: izin ver / reddet
  function ask(id, tool, input, signal) {
    const st = get(id)
    return new Promise(resolve => {
      const reqId = Math.random().toString(36).slice(2, 10)
      const done = allow => { clearTimeout(timer); st.pending.delete(reqId); signal?.removeEventListener('abort', onAbort); emit(id, { type: 'permission-done', reqId }); resolve(allow) }
      const onAbort = () => done(false)
      const timer = setTimeout(() => done(false), PERMISSION_TIMEOUT_MS)
      signal?.addEventListener('abort', onAbort)
      const ps = permSummary(tool, input)
      const summary = ps.text
      if (ps.truncated) { log(id, 'info', `${tool} isteği çok uzun olduğu için otomatik reddedildi`); return resolve(false) }
      st.pending.set(reqId, { done, tool, summary })
      emit(id, { type: 'permission', reqId, tool, summary })
    })
  }

  async function runSim(id, text, def, signal) {
    const sleep = ms => new Promise((res, rej) => {
      if (signal.aborted) return rej(new Error('iptal'))
      const t = setTimeout(res, ms)
      signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('iptal')) }, { once: true })
    })
    log(id, 'info', 'Simülasyon: gerçek agent çalışmıyor')
    await sleep(900)
    if (def.perms.tools.Read !== 'off') { log(id, 'tool', 'Read README.md'); await sleep(900) }
    if (def.perms.tools.WebSearch !== 'off') { log(id, 'tool', `WebSearch ${short(text, 40)}`); await sleep(900) }
    for (const t of ['Edit', 'Write', 'Bash']) {
      const mode = def.perms.tools[t]
      if (mode === 'off') continue
      if (mode === 'ask' && def.perms.mode === 'auto') {
        log(id, 'tool', `${t} (otomatik mod: onaylandı)`)
      } else if (mode === 'ask') {
        const ok = await ask(id, t, { file_path: 'notlar.md', command: 'ls -la' }, signal)
        log(id, ok ? 'tool' : 'info', ok ? `${t} (izin verildi)` : `${t} reddedildi`)
      } else log(id, 'tool', `${t} (izinli)`)
      await sleep(700)
      break
    }
    await sleep(600)
    return `Simülasyon sonucu: "${short(text, 80)}" görevi ${def.name} tarafından tamamlanmış gibi gösterildi. Gerçek çalıştırma için sunucuyu simülasyon dışı başlatın.`
  }

  async function runReal(id, text, def, signal, abortController) {
    const { query } = await import('@anthropic-ai/claude-agent-sdk')
    const p = def.perms
    const on = TOOL_LIST.map(t => t.id).filter(t => p.tools[t] !== 'off')
    const allow = on.filter(t => p.tools[t] === 'allow')
    const options = {
      cwd: resolveCwd(p.cwd),
      tools: on,
      allowedTools: allow,
      permissionMode: p.mode === 'auto' ? 'auto' : 'default', // auto: model karar verir, emin olamazsa canUseTool ile size sorar
      settingSources: [], // kullanıcının genel ayarları bu izin düzenini değiştirmesin
      maxTurns: 30,
      abortController,
      systemPrompt: { type: 'preset', preset: 'claude_code', append: `Sen "${def.name}" adlı, "${def.role}" rolünde çalışan bir ofis ajanısın. Kullanıcıya Türkçe, kısa ve net yanıt ver. Görevi bitirince sonucu 3-6 cümleyle özetle.` },
      canUseTool: async (tool, input, { signal: s }) => {
        if (!on.includes(tool)) return { behavior: 'deny', message: 'Bu araç bu ajan için kapalı.' }
        const ok = await ask(id, tool, input, s)
        return ok ? { behavior: 'allow', updatedInput: input } : { behavior: 'deny', message: 'Kullanıcı reddetti.' }
      },
    }
    if (p.model) options.model = p.model
    let result = ''
    let produced = false // ajan bir şey ürettiyse görevi başka CLI ile yeniden denemeyiz (iki kez çalışmasın)
    const run = async opts => {
      for await (const msg of query({ prompt: text, options: opts })) {
        produced = true
        if (msg.type === 'assistant') {
          for (const b of msg.message?.content ?? []) {
            if (b.type === 'text' && b.text?.trim()) log(id, 'text', b.text)
            else if (b.type === 'tool_use') log(id, 'tool', `${b.name} ${summarize(b.name, b.input)}`)
          }
        } else if (msg.type === 'result') {
          if (msg.subtype === 'success') result = msg.result ?? ''
          else throw new Error(`Agent durdu (${msg.subtype})`)
        }
      }
    }
    const explicit = process.env.AGENT_OFFICE_CLAUDE || process.env.CLAUDE_CODE_PATH
    let spawner = null
    if (explicit && fs.existsSync(explicit)) { options.pathToClaudeCodeExecutable = explicit; options.spawnClaudeCodeProcess = spawner = makeSpawner(explicit); if (explicit.endsWith('.js')) options.env = localEnv() } // açıkça verildiyse hep onu kullan
    try {
      await run(options)
    } catch (e) {
      // Paketli ikili yok ya da çalışmıyor (ör. android-arm64): sırayla yerel JS sürümü, sonra PATH'teki `claude` denenir
      const m = String(e?.message)
      if (!(NO_NATIVE.test(m) || LAUNCH_FAIL.test(m)) || options.pathToClaudeCodeExecutable || produced) throw e
      const sys = findClaude()
      const loc = localClaude()
      // Sıra: yerel yerel-ikili (en son) → PATH'teki claude (ör. Termux sarmalayıcısı) → yerel JS sürümü
      const cands = [...(loc?.kind === 'native' ? [loc] : []), ...(sys ? [{ path: sys, kind: 'sys' }] : []), ...(loc?.kind === 'js' ? [loc] : [])]
      let ok = false
      for (const c of cands) {
        log(id, 'info', `Paketli Claude Code çalışmıyor; deneniyor: ${c.path}`)
        const sp = makeSpawner(c.path)
        try { await run({ ...options, pathToClaudeCodeExecutable: c.path, spawnClaudeCodeProcess: sp, ...(c.kind !== 'sys' ? { env: localEnv() } : {}) }); ok = true; break }
        catch (e2) {
          const m2 = String(e2?.message)
          if (!produced && (NO_NATIVE.test(m2) || LAUNCH_FAIL.test(m2) || /exited with code|ENOENT|EACCES/i.test(m2))) { log(id, 'info', `Olmadı: ${short(m2, 140)}${sp.stderrTail() ? ' — ' + short(sp.stderrTail(), 200) : ''}`); continue }
          throw e2
        }
      }
      if (!ok) throw new Error('NO_CLAUDE')
    }
    return result || 'Görev tamamlandı.'
  }

  async function start(id, text) {
    const base = AGENTS.find(a => a.id === id)
    if (!base) return { error: 'bilinmeyen ajan' }
    text = String(text ?? '').trim().slice(0, 4000)
    if (!text) return { error: 'görev boş' }
    const st = get(id)
    if (st.state === 'working') return { error: 'bu ajan zaten çalışıyor' }
    if (running >= MAX_RUNNING) return { error: `aynı anda en fazla ${MAX_RUNNING} ajan çalışabilir` }
    const ov = readOverrides()[id] ?? {}
    const def = { name: ov.name ?? base.name, role: ov.role ?? base.role, perms: effectivePerms(id) }
    const abortController = new AbortController()
    st.abort = abortController
    st.result = null
    st.log = []
    running++
    emit(id, { type: 'task', text })
    setState(id, 'working')
    ;(async () => {
      try {
        const out = sim ? await runSim(id, text, def, abortController.signal) : await runReal(id, text, def, abortController.signal, abortController)
        st.result = out
        emit(id, { type: 'result', text: out })
        setState(id, 'done')
      } catch (e) {
        const cancelled = abortController.signal.aborted
        const msg = cancelled ? 'İptal edildi' : humanize(e)
        log(id, 'error', msg)
        emit(id, { type: 'error', text: msg })
        setState(id, 'idle')
      } finally {
        running--
        st.abort = null
        for (const p of [...st.pending.values()]) p.done(false)
      }
    })()
    return { ok: true }
  }

  function humanize(e) {
    const m = String(e?.message ?? e)
    if (/auth|login|api key|credential|401|403/i.test(m)) return 'Kimlik doğrulama yok: terminalde `claude` ile giriş yapın ya da ANTHROPIC_API_KEY tanımlayın. (' + short(m, 120) + ')'
    if (m === 'NO_CLAUDE' || NO_NATIVE.test(m) || LAUNCH_FAIL.test(m)) return 'Bu cihazda Claude Code çalıştırılamadı. Çözüm: terminalde `agent-office setup-claude` (en son Claude Code sürümünü dener; çalışmazsa uyumlu sürümü kurar), sonra `agent-office claude` ile /login yapın. Sadece denemek için: agent-office start --sim'
    if (/Cannot find package|ERR_MODULE_NOT_FOUND/.test(m)) return 'Claude Agent SDK kurulu değil: `npm install` çalıştırın.'
    return short(m, 300)
  }

  return {
    start,
    // Sunucu kapanırken: çalışan tüm ajanları iptal et (CLI süreçleri ve Bash çocukları yetim kalmasın)
    cancelAll() { let n = 0; for (const st of state.values()) if (st.abort) { st.abort.abort(); n++ } return n },
    cancel(id) { const st = get(id); if (st.abort) { st.abort.abort(); return true } return false },
    answer(id, reqId, allow) { const p = get(id).pending.get(reqId); if (p) { p.done(!!allow); return true } return false },
    snapshot() {
      const out = {}
      for (const [id, st] of state) {
        out[id] = { state: st.state, log: st.log, result: st.result, permissions: [...st.pending].map(([reqId, p]) => ({ reqId, tool: p.tool, summary: p.summary })) }
      }
      return out
    },
    sim,
  }
}
