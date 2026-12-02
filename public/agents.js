// Ajan listesi: varsayılanlar (agents-data.js) + kullanıcının verdiği ad/rol değişiklikleri.
// Değişiklikler sunucuda ~/.agent-office/agents.json içinde saklanır; sunucu yoksa tarayıcıda (localStorage).
import { AGENTS, DEFAULT_PERMS } from './agents-data.js'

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

export function applyOverride(id, patch) {
  const a = AGENTS.find(x => x.id === id)
  if (!a) return null
  if (patch.name) a.name = patch.name
  if (patch.role) a.role = patch.role
  if (patch.perms) a.perms = patch.perms
  return a
}

for (const a of AGENTS) a.perms = structuredClone(DEFAULT_PERMS)
const saved = await loadOverrides()
for (const [id, patch] of Object.entries(saved)) applyOverride(id, patch)

// Yeni ad/rolü kaydet (sunucu varsa orada, yoksa tarayıcıda)
export async function saveAgent(id, patch) {
  const a = applyOverride(id, patch)
  if (!a) return false
  try {
    const r = await fetch(`/api/agents/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) })
    if (r.ok) return true
  } catch {}
  const all = lsRead()
  all[id] = { ...all[id], ...patch }
  lsWrite(all)
  return true
}

export { AGENTS }
