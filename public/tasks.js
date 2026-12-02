// Görev paneli: WebSocket bağlantısı, canlı log, izin soruları ve yetki düzenleyici.
// Sunucudan ya da ajan çıktısından gelen metin yalnızca textContent ile yazılır (HTML olarak yorumlanmaz).
import { TOOL_LIST, DEFAULT_PERMS, PRESETS, MODELS, MODEL_LABELS } from './agents-data.js'
import { saveAgent } from './agents.js'

const STATE_LABEL = { off: 'Kapalı', ask: 'Sor', allow: 'İzinli' }
const MODEL_LABEL = MODEL_LABELS
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e[k] = v }
  kids.forEach(k => k && e.append(k))
  return e
}

export function createTasks({ $, byId, getSelected, setStatus, showBubble, markAttention }) {
  const S = new Map()
  const st = id => { if (!S.has(id)) S.set(id, { state: 'idle', log: [], result: null, error: null, perms: [] }); return S.get(id) }
  const drafts = new Map()
  let ws = null, mode = null

  // ---------- bağlantı ----------
  function send(o) { if (ws?.readyState === 1) { ws.send(JSON.stringify(o)); return true } return false }
  function connect() {
    ws = new WebSocket(`ws://${location.host}/ws`)
    ws.onmessage = ev => { try { handle(JSON.parse(ev.data)) } catch (e) { console.warn(e) } }
    ws.onopen = () => render()
    ws.onclose = () => { mode = null; render(); setTimeout(connect, 2000) }
  }

  function handle(m) {
    if (m.type === 'hello') {
      mode = m.mode
      for (const [id, s] of S) if (!(m.agents ?? {})[id] && (s.state !== 'idle' || s.perms.length)) { Object.assign(s, { state: 'idle', perms: [] }); setStatus(id, 'idle'); markAttention(id, false) }
      for (const [id, s] of Object.entries(m.agents ?? {})) {
        Object.assign(st(id), { state: s.state, log: s.log ?? [], result: s.result, by: s.by ?? null, perms: s.permissions ?? [] })
        setStatus(id, s.state === 'working' ? 'working' : s.state === 'done' ? 'done' : 'idle')
        markAttention(id, (s.permissions ?? []).length > 0)
      }
      render(); return
    }
    const id = m.agentId
    if (!byId[id]) return
    const s = st(id)
    if (m.type === 'task') { s.log = []; s.result = null; s.error = null; s.by = m.by ?? null }
    else if (m.type === 'status') { s.state = m.state; setStatus(id, m.state === 'working' ? 'working' : m.state === 'done' ? 'done' : 'idle'); if (m.state !== 'working') { s.perms = []; markAttention(id, false) } }
    else if (m.type === 'log') { s.log.push({ kind: m.kind, text: m.text }); if (s.log.length > 300) s.log.shift() }
    else if (m.type === 'result') { s.result = m.text; showBubble(id, m.text) }
    else if (m.type === 'error') { s.error = m.text }
    else if (m.type === 'permission') { s.perms.push({ reqId: m.reqId, tool: m.tool, summary: m.summary }); markAttention(id, true) }
    else if (m.type === 'permission-done') { s.perms = s.perms.filter(p => p.reqId !== m.reqId); markAttention(id, s.perms.length > 0) }
    if (id === getSelected()) render()
  }

  // ---------- yetki düzenleyici ----------
  const toolSel = {}
  function buildEditor() {
    const box = $('perm-tools')
    box.replaceChildren()
    for (const t of TOOL_LIST) {
      const sel = el('select', { id: `pt-${t.id}` })
      for (const s of ['off', 'ask', 'allow']) sel.append(el('option', { value: s, text: STATE_LABEL[s] }))
      toolSel[t.id] = sel
      box.append(el('label', { class: 'pt' + (t.risk === 'high' ? ' risk' : '') }, el('span', { text: t.label }), sel))
    }
    const pmode = $('pm-mode'); pmode.replaceChildren()
    for (const m of ['manual', 'auto']) pmode.append(el('option', { value: m, text: m === 'auto' ? 'Otomatik' : 'Manuel' }))
    const mdl = $('pm-model'); mdl.replaceChildren()
    for (const m of MODELS) mdl.append(el('option', { value: m, text: MODEL_LABEL[m] }))
    const pre = $('perm-presets'); pre.replaceChildren()
    for (const [name, tools] of Object.entries(PRESETS)) pre.append(el('button', { type: 'button', class: 'ghost sm', text: name, onclick: () => { for (const t of TOOL_LIST) toolSel[t.id].value = tools[t.id] } }))
  }
  function fillEditor(id) {
    const p = byId[id].perms ?? DEFAULT_PERMS
    for (const t of TOOL_LIST) toolSel[t.id].value = p.tools?.[t.id] ?? DEFAULT_PERMS.tools[t.id]
    $('pm-cwd').value = p.cwd ?? ''
    const inh = $('pm-model').querySelector('option[value="inherit"]')
    if (inh) inh.disabled = !!byId[id].main // ana agentın 'ana agent ile aynı' modeli olmaz
    $('pm-model').value = byId[id].main && p.model === 'inherit' ? '' : (p.model ?? '')
    $('pm-mode').value = p.mode ?? 'manual'
    $('pm-msg').textContent = ''
  }
  async function saveEditor() {
    const id = getSelected(); if (!id) return
    const perms = { tools: Object.fromEntries(TOOL_LIST.map(t => [t.id, toolSel[t.id].value])), cwd: $('pm-cwd').value.trim(), model: $('pm-model').value, mode: $('pm-mode').value }
    const r = await saveAgent(id, { perms })
    $('pm-msg').textContent = r.ok ? 'Kaydedildi' : `Kaydedilemedi: ${r.error}`
    if (r.ok) render() // kartta model etiketi güncellensin
  }

  // ---------- görünüm ----------
  let shownFor = null
  function render() {
    const chip = $('mode-chip')
    chip.textContent = mode === 'real' ? 'Gerçek agent' : mode === 'sim' ? 'Simülasyon' : 'Sunucuya bağlı değil'
    chip.dataset.mode = mode ?? 'off'
    const id = getSelected()
    if (!id) return
    const s = st(id)
    const working = s.state === 'working'
    if (shownFor !== id) {
      if (shownFor) drafts.set(shownFor, $('task').value)
      $('task').value = drafts.get(id) ?? ''
      fillEditor(id)
      shownFor = id
    }
    const ag = byId[id]
    $('c-model').textContent = MODEL_LABEL[ag.perms?.model ?? ''] ?? ag.perms?.model
    const hint = $('role-hint')
    hint.hidden = !(ag.main || s.by)
    hint.textContent = ag.main ? 'Ana agent: görevi uygun alt agentlara devreder, sonuçları birleştirir.' : s.by ? `Ana agent (${byId[s.by]?.name ?? 'Şef'}) tarafından görevlendirildi.${working ? ' İptal için ana agentı durdurun.' : ''}` : ''
    $('task').disabled = working
    $('go').hidden = working
    $('stop').hidden = !working || !!s.by // ana agentın devrettiği alt robot buradan iptal edilmez (ana agent durdurulur)
    $('c-edit').disabled = working
    if (working) $('c-form').hidden = true
    $('go').disabled = !mode
    $('perms').querySelectorAll('select,input,button').forEach(e => { e.disabled = working })
    const log = $('log')
    const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 8
    log.replaceChildren(...s.log.slice(-80).map(l => el('div', { class: `l ${l.kind}`, text: l.text })))
    if (stick) log.scrollTop = log.scrollHeight
    log.hidden = s.log.length === 0
    const res = $('result')
    res.hidden = !(s.result || s.error)
    res.className = s.error && !s.result ? 'err' : ''
    res.textContent = s.result || s.error || ''
    const permBox = $('perm')
    permBox.replaceChildren(...s.perms.map(p => el('div', { class: 'ask' },
      el('div', { class: 'q' }, el('b', { text: TOOL_LIST.find(t => t.id === p.tool)?.label ?? p.tool }), el('span', { text: ' için izin istiyor' })),
      el('code', { text: p.summary }),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'go on', text: 'İzin ver', onclick: () => send({ type: 'permission-reply', agentId: id, reqId: p.reqId, allow: true }) }),
        el('button', { type: 'button', class: 'ghost', text: 'Reddet', onclick: () => send({ type: 'permission-reply', agentId: id, reqId: p.reqId, allow: false }) })))))
    permBox.hidden = s.perms.length === 0
  }

  // ---------- olaylar ----------
  buildEditor()
  $('go').addEventListener('click', () => {
    const id = getSelected(), text = $('task').value.trim()
    if (!id || !text) return
    if (!send({ type: 'task', agentId: id, text })) { st(id).error = 'Sunucuya bağlı değil'; render() }
  })
  $('task').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('go').click() })
  $('stop').addEventListener('click', () => { const id = getSelected(); if (id) send({ type: 'cancel', agentId: id }) })
  $('pm-save').addEventListener('click', saveEditor)
  connect()

  return { render, state: st }
}
