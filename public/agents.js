// Ajan listesi: varsayılanlar (agents-data.js) + kullanıcının verdiği ad/rol değişiklikleri.
// Değişiklikler sunucuda ~/.agent-office/agents.json içinde saklanır; sunucu yoksa tarayıcıda (localStorage).
import { AGENTS, DEFAULT_PERMS, DEFAULT_ROLES } from './agents-data.js'
import { applyRoster } from './roster.js'

const LS = 'agent-office:agents'
const lsRead = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') } catch { return {} } }
const lsWrite = v => { try { localStorage.setItem(LS, JSON.stringify(v)) } catch {} }

async function loadOverrides() {
  try {
    const r = await fetch('/api/agents', { signal: AbortSignal.timeout(1500) })
    if (r.ok) return await r.json()
  } catch {}
  return lsRead()
}

const plain = v => String(v).replace(/[\u0000-\u001f<>]/g, '').trim()
export function applyOverride(id, patch) {
  const a = AGENTS.find(x => x.id === id)
  if (!a) return null
  if (patch.name) a.name = plain(patch.name).slice(0, 20) || a.name
  if (patch.role) a.role = plain(patch.role).slice(0, 28) || a.role
  if (patch.perms) a.perms = patch.perms
  if (patch.roleId) { a.roleId = patch.roleId; const r = ROLES.find(x => x.id === patch.roleId); if (r) { a.role = r.name; a.icon = r.icon } }
  return a
}

// Roller (sunucudan; yoksa varsayılanlar)
export let ROLES = DEFAULT_ROLES.map(r => ({ ...r, builtin: true }))
try { const r = await fetch('/api/roles', { signal: AbortSignal.timeout(1500) }); if (r.ok) ROLES = await r.json() } catch {}
// Eklenen/silinen ajanlar (sunucu varsa orada, yoksa varsayılan liste)
try { const r = await fetch('/api/roster', { signal: AbortSignal.timeout(1500) }); if (r.ok) applyRoster(await r.json(), id => ROLES.find(x => x.id === id)) } catch {}
for (const a of AGENTS) a.perms = a.perms ?? structuredClone(DEFAULT_PERMS)
const saved = await loadOverrides()
for (const ag of AGENTS) { const r = ROLES.find(x => x.id === ag.roleId); if (r) { ag.role = r.name; ag.icon = r.icon } }
for (const [id, patch] of Object.entries(saved)) applyOverride(id, patch)

// Yeni ad/rolü kaydet (sunucu varsa orada, yoksa tarayıcıda)
// Dönüş: { ok, error? }. Sunucu reddederse (ör. ajan çalışıyor) hiçbir şey değişmez.
export async function saveAgent(id, patch) {
  if (!AGENTS.some(x => x.id === id)) return { ok: false, error: 'bilinmeyen ajan' }
  try {
    const r = await fetch(`/api/agents/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) })
    if (r.ok) { applyOverride(id, patch); return { ok: true } }
    const j = await r.json().catch(() => ({}))
    return { ok: false, error: j.error || `sunucu reddetti (${r.status})` }
  } catch {} // sunucu yok: yalnızca tarayıcıda sakla
  applyOverride(id, patch)
  const all = lsRead()
  all[id] = { ...all[id], ...patch }
  lsWrite(all)
  return { ok: true }
}

export { AGENTS }
