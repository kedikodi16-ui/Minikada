// Ajan çalıştırıcı: gerçek mod (Claude Agent SDK) ya da simülasyon.
// Yetkiler normal alt agentlardaki gibi: araç başına Kapalı / Sor / İzinli.
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { AGENTS, TOOL_LIST, MODEL_LABELS } from '../public/agents-data.js'
import { ROOMS } from '../public/layout.js'
import { home, readOverrides, effectivePerms, roleOfAgent } from './store.js'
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

// ---------- Ana agent (orkestratör) ----------
const ROOM_HINT = {
  research: 'araştırma, bilgi toplama, dosya/web inceleme',
  dev: 'yazılım geliştirme, kod yazma, hata ayıklama',
  writing: 'metin, doküman ve özet yazma',
  review: 'denetim, kalite kontrol, gözden geçirme',
}
const ROOM_NAME = Object.fromEntries(ROOMS.map(r => [r.id, r.name]))
const DELEGATE_TOOLS = ['Agent', 'Task'] // yeni CLI'de `Agent`, eski sürümlerde (2.1.112) `Task`
const toolsOf = perms => TOOL_LIST.map(t => t.id).filter(t => perms.tools[t] !== 'off')

// Ana agent için alt agent tanımları: her alt agent kendi rolü, araçları ve modeliyle çalışır
function buildOrchestra(mainId, mainDef) {
  const agents = {}, perms = new Map(), names = new Map()
  const ov = readOverrides()
  for (const a of AGENTS) {
    if (a.id === mainId || a.main) continue
    const o = ov[a.id] ?? {}
    const rl = roleOfAgent(a.id)
    const name = o.name ?? a.name, role = rl?.name ?? o.role ?? a.role, instr = rl?.instructions ?? ''
    const p = effectivePerms(a.id)
    perms.set(a.id, p); names.set(a.id, { name, role })
    const model = p.model === 'inherit' ? 'inherit' : p.model || undefined
    agents[a.id] = {
      description: `${name} — ${role} (${ROOM_NAME[a.room] ?? a.room}). ${instr ? short(instr, 160) : ROOM_HINT[a.room] ?? 'genel işler'} için kullan.`,
      prompt: `Sen "${name}" adlı, "${role}" rolünde çalışan bir ofis ajanısın.${instr ? `\nRolünün kuralları (her zaman uy):\n${instr}\n` : ' '}Ana agentın (Şef) verdiği görevi yap. Türkçe, kısa ve net yanıt ver; sonucu 2-5 cümleyle özetle.`,
      tools: toolsOf(p),
      ...(model ? { model } : {}),
    }
  }
  // Ana agentın araç listesi = kendi araçları + alt agentların araçları (yetkiyi canUseTool çağıran ajana göre denetler)
  const union = new Set(toolsOf(mainDef.perms))
  for (const p of perms.values()) for (const t of toolsOf(p)) union.add(t)
  return { agents, perms, names, tools: [...union, ...DELEGATE_TOOLS], keyByAgentId: new Map(), owners: new Map(), modelLogged: new Set() }
}

function orchestratorPrompt(def, orch) {
  const own = toolsOf(def.perms).join(', ') || 'yok'
  return `Sen "${def.name}" adlı ANA AGENTsın (orkestratör). Kullanıcının görevini al, uygun alt agentlara devret ve sonuçları birleştir.
- Alt agentları \`Agent\` aracıyla çağır (eski sürümlerde \`Task\`): subagent_type = alt agentın kimliği (ör. research-3). Hangi alt agent ne işe yarar, araç açıklamasında yazıyor.
- Birbirinden bağımsız parçaları aynı anda (paralel) devret, en fazla 5 alt agent çağır. Çağrıda \`model\` parametresi VERME (her alt agentın modeli ofiste ayarlı) ve \`run_in_background=false\` ver; sonuçları bekle.
- Kendi araçların: ${own}. Bunların dışındaki işleri alt agentlara devret; alt agentlar başka agent çağıramaz.
- Alt agentlardan gelen sonuçları 3-6 cümleyle birleştirip Türkçe, kısa ve net yanıtla; hangi alt agentın ne yaptığını belirt.${def.instructions ? `\nRolünün ek kuralları (her zaman uy):\n${def.instructions}` : ''}`
}

// Alt agent sonucu SDK'nın çerçevesiyle gelir ("[Subagent hand-back] … The report follows:\n  <rapor>\nagentId: …\n<usage>…"): yalnızca raporu al
function cleanSubReport(t) {
  let s = String(t ?? '')
  const i = s.indexOf('The report follows:')
  if (i >= 0) s = s.slice(i + 'The report follows:'.length)
  s = s.replace(/<tools-used-before-summary>[\s\S]*?<\/tools-used-before-summary>/g, '')
  s = s.replace(/\n?agentId:[\s\S]*$/, '')
  return s.split('\n').map(l => l.replace(/^ {2}/, '')).join('\n').trim()
}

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

  // ---- Devredilen görevler (ana agent → alt agent) ----
  const deleg = new Map() // toolUseId -> { sub, passive }
  function beginDelegation(mainId, sub, toolUseId, desc) {
    const st = get(sub)
    const busyStandalone = st.state === 'working' && !st.deleg // kullanıcı bu ajana zaten kendi görevini vermiş: durumunu ezme
    deleg.set(toolUseId, { sub, passive: busyStandalone, mainId })
    if (busyStandalone) { log(sub, 'info', `Ana agent de görev devretti: ${short(desc, 120)}`); return }
    st.deleg = (st.deleg ?? 0) + 1
    if (st.deleg === 1) { st.result = null; st.log = []; st.by = mainId; emit(sub, { type: 'task', text: short(desc, 300), by: mainId }); setState(sub, 'working') }
    else log(sub, 'info', `Yeni devir: ${short(desc, 120)}`)
  }
  function endDelegation(toolUseId, text, failed) {
    const d = deleg.get(toolUseId)
    if (!d) return
    deleg.delete(toolUseId)
    if (d.passive) return
    const st = get(d.sub)
    st.deleg = Math.max(0, (st.deleg ?? 1) - 1)
    if (st.deleg > 0) return
    for (const p of [...st.pending.values()]) p.done(false)
    if (failed) { setState(d.sub, 'idle'); return }
    st.result = text || 'Görev tamamlandı.'
    emit(d.sub, { type: 'result', text: st.result })
    setState(d.sub, 'done')
  }
  // yalnızca BU ana agentın devirleri (başka bir ajanın görevi bitince devredilen robotlar sıfırlanmasın)
  function endAllDelegations(mainId, failed = true) { for (const [tu, d] of [...deleg]) if (d.mainId === mainId) endDelegation(tu, '', failed) }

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

  async function runSimMain(id, text, def, signal) {
    const sleep = ms => new Promise((res, rej) => {
      if (signal.aborted) return rej(new Error('iptal'))
      const t = setTimeout(res, ms)
      signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('iptal')) }, { once: true })
    })
    const orch = buildOrchestra(id, def)
    const keys = Object.keys(orch.agents)
    let h = 0; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0
    const picks = [0, 1, 2].map(i => keys[(h + i * 7) % keys.length]).filter((k, i, a) => a.indexOf(k) === i)
    log(id, 'info', 'Simülasyon: ana agent görevi alt agentlara dağıtıyor')
    await sleep(700)
    const out = await Promise.all(picks.map(async (k, i) => {
      const { name, role } = orch.names.get(k)
      const tu = `sim-${k}-${i}`
      const desc = `${short(text, 60)} (${role} payı)`
      log(id, 'tool', `Agent → ${name}: ${desc}`)
      beginDelegation(id, k, tu, desc)
      try {
        const p = orch.perms.get(k)
        log(k, 'info', `model: ${MODEL_LABELS[p.model] ?? p.model} (simülasyon)`)
        await sleep(900 + i * 500)
        log(k, 'tool', 'Read README.md')
        await sleep(900)
        const ask1 = ['Edit', 'Write', 'Bash'].find(t => p.tools[t] === 'ask')
        if (ask1) { const ok = await ask(k, ask1, { file_path: 'notlar.md', command: 'ls -la' }, signal); log(k, ok ? 'tool' : 'info', ok ? `${ask1} (izin verildi)` : `${ask1} reddedildi`) }
        await sleep(600)
        const r = `${name}: "${short(text, 50)}" için ${role.toLowerCase()} görevini tamamladım (simülasyon).`
        endDelegation(tu, r, false)
        log(id, 'text', `${name} bitirdi.`)
        return r
      } catch (e) { endDelegation(tu, '', true); throw e }
    }))
    return `Simülasyon: ana agent ${picks.length} alt agentı görevlendirdi.\n${out.join('\n')}`
  }

  async function runSim(id, text, def, signal) {
    if (AGENTS.find(a => a.id === id)?.main) return runSimMain(id, text, def, signal)
    const sleep = ms => new Promise((res, rej) => {
      if (signal.aborted) return rej(new Error('iptal'))
      const t = setTimeout(res, ms)
      signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('iptal')) }, { once: true })
    })
    log(id, 'info', 'Simülasyon: gerçek agent çalışmıyor')
    if (def.instructions) log(id, 'info', `Rol (${def.role}) kuralı: ${short(def.instructions, 110)}`)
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
    const on = toolsOf(p)
    const allow = on.filter(t => p.tools[t] === 'allow')
    const orch = AGENTS.find(a => a.id === id)?.main ? buildOrchestra(id, def) : null
    const options = {
      cwd: resolveCwd(p.cwd),
      tools: orch ? orch.tools : on,
      // Orkestratör modunda yetkiyi canUseTool çağıran ajana göre verir (allowedTools alt agentların 'sor' ayarını delerdi)
      allowedTools: orch ? [] : allow,
      permissionMode: p.mode === 'auto' ? 'auto' : 'default', // auto: model karar verir, emin olamazsa canUseTool ile size sorar
      settingSources: [], // kullanıcının genel ayarları bu izin düzenini değiştirmesin
      maxTurns: 30,
      abortController,
      systemPrompt: { type: 'preset', preset: 'claude_code', append: orch ? orchestratorPrompt(def, orch) : `Sen "${def.name}" adlı, "${def.role}" rolünde çalışan bir ofis ajanısın.${def.instructions ? `\nRolünün kuralları (her zaman uy):\n${def.instructions}\n` : ' '}Kullanıcıya Türkçe, kısa ve net yanıt ver. Görevi bitirince sonucu 3-6 cümleyle özetle.` },
      canUseTool: async (tool, input, { signal: s, agentID }) => {
        // Kim çağırıyor? Alt agent ise onun kendi yetkisi geçerli; kimliği bilinmeyen alt agent çağrısı her zaman kullanıcıya sorulur
        let callerId = id, perms = p, force = false
        if (orch && agentID) {
          const k = orch.keyByAgentId.get(agentID)
          if (k) { callerId = k; perms = orch.perms.get(k) } else force = true
        }
        if (orch && DELEGATE_TOOLS.includes(tool)) return callerId === id && !force ? { behavior: 'allow', updatedInput: input } : { behavior: 'deny', message: 'Alt agentlar başka agent çağıramaz.' }
        const state = perms.tools[tool] ?? 'off'
        if (state === 'off') return { behavior: 'deny', message: 'Bu araç bu ajan için kapalı.' }
        if (state === 'allow' && !force) return { behavior: 'allow', updatedInput: input }
        const ok = await ask(callerId, tool, input, s)
        return ok ? { behavior: 'allow', updatedInput: input } : { behavior: 'deny', message: 'Kullanıcı reddetti.' }
      },
    }
    if (orch) {
      options.agents = orch.agents
      options.maxTurns = 60
      options.hooks = {
        // alt agentın iç kimliği → ofis kimliği (izin sorularını doğru robota yönlendirmek için)
        SubagentStart: [{ hooks: [async input => { if (orch.agents[input.agent_type]) orch.keyByAgentId.set(input.agent_id, input.agent_type); return {} }] }],
        // Yetkiyi CLI'nin izin kurallarından ve 'auto' sınıflandırıcıdan ÖNCE, çağıran ajana göre zorla: yoksa ana agentın 'Kapalı'
        // araçları (alt agentlar için açık oldukları için araç listesinde durur) okuma komutlarında ya da auto modda delinirdi.
        PreToolUse: [{ hooks: [async input => {
          const out = (decision, reason, updatedInput) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, ...(reason ? { permissionDecisionReason: reason } : {}), ...(updatedInput ? { updatedInput } : {}) } })
          const tool = input.tool_name
          let callerId = id, perms = p, unknown = false
          if (input.agent_id) { const k = orch.keyByAgentId.get(input.agent_id); if (k) { callerId = k; perms = orch.perms.get(k) } else unknown = true }
          if (DELEGATE_TOOLS.includes(tool)) {
            if (callerId !== id || unknown) return out('deny', 'Alt agentlar başka agent çağıramaz.')
            const { model: _ignored, ...rest } = input.tool_input ?? {} // ana agent alt agentın modelini ezemez: ofiste seçilen model geçerli
            if (!orch.agents[rest.subagent_type]) return out('deny', 'Yalnızca ofisteki alt agentlar çağrılabilir (subagent_type = ajan kimliği, ör. research-3).')
            return out('allow', undefined, { ...rest, run_in_background: false }) // sonuç beklenir: robot gerçekten bitince "bitti" olur
          }
          if (unknown) return out('ask', 'Alt agent kimliği doğrulanamadı; onayınız gerekiyor.')
          const state = perms.tools[tool] ?? 'off'
          if (state === 'off') return out('deny', 'Bu araç bu ajan için kapalı.')
          if (state === 'ask') return out('ask')
          return {}
        }] }],
      }
    }
    if (p.model && p.model !== 'inherit') options.model = p.model
    let result = ''
    let produced = false // ajan bir şey ürettiyse görevi başka CLI ile yeniden denemeyiz (iki kez çalışmasın)
    const run = async opts => {
      for await (const msg of query({ prompt: text, options: opts })) {
        produced = true
        if (msg.type === 'assistant') {
          const owner = orch && msg.parent_tool_use_id ? orch.owners.get(msg.parent_tool_use_id) : null // alt agentın mesajı
          const target = owner ?? id
          if (owner && !orch.modelLogged.has(msg.parent_tool_use_id) && msg.message?.model) { orch.modelLogged.add(msg.parent_tool_use_id); log(owner, 'info', `model: ${msg.message.model}`) }
          for (const b of msg.message?.content ?? []) {
            if (b.type === 'text' && b.text?.trim()) log(target, 'text', b.text)
            else if (b.type === 'tool_use') {
              const sub = orch && DELEGATE_TOOLS.includes(b.name) ? b.input?.subagent_type : null
              if (sub && orch.agents[sub]) {
                orch.owners.set(b.id, sub)
                const desc = b.input.description || b.input.prompt || ''
                log(id, 'tool', `${b.name} → ${orch.names.get(sub).name}: ${short(desc, 120)}`)
                beginDelegation(id, sub, b.id, desc)
              } else log(target, 'tool', `${b.name} ${summarize(b.name, b.input)}`)
            }
          }
        } else if (msg.type === 'user' && orch) {
          // alt agent bitti: Agent/Task aracının sonucu
          for (const b of Array.isArray(msg.message?.content) ? msg.message.content : []) {
            if (b.type === 'tool_result' && orch.owners.has(b.tool_use_id)) {
              const t = Array.isArray(b.content) ? b.content.map(c => c?.text ?? '').join('\n') : String(b.content ?? '')
              endDelegation(b.tool_use_id, cleanSubReport(t), !!b.is_error)
            }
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
    const rl = roleOfAgent(id)
    const def = { name: ov.name ?? base.name, role: rl?.name ?? ov.role ?? base.role, instructions: rl?.instructions ?? '', perms: effectivePerms(id) }
    const abortController = new AbortController()
    st.abort = abortController
    st.result = null
    st.by = null
    st.log = []
    running++
    emit(id, { type: 'task', text })
    setState(id, 'working')
    ;(async () => {
      try {
        const out = sim ? await runSim(id, text, def, abortController.signal) : await runReal(id, text, def, abortController.signal, abortController)
        endAllDelegations(id, false)
        st.result = out
        emit(id, { type: 'result', text: out })
        setState(id, 'done')
      } catch (e) {
        endAllDelegations(id, true) // devredilen alt robotlar masasına dönsün
        const cancelled = abortController.signal.aborted
        const msg = cancelled ? 'İptal edildi' : humanize(e)
        log(id, 'error', msg)
        emit(id, { type: 'error', text: msg })
        setState(id, 'idle')
      } finally {
        running--
        endAllDelegations(id, true)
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
        out[id] = { state: st.state, log: st.log, result: st.result, by: st.by ?? null, permissions: [...st.pending].map(([reqId, p]) => ({ reqId, tool: p.tool, summary: p.summary })) }
      }
      return out
    },
    sim,
  }
}
