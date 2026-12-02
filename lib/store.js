// Ajan adı/rol değişikliklerinin kalıcı saklandığı yer: ~/.agent-office/agents.json
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { AGENTS, TOOL_LIST, TOOL_STATES, MODELS, PERM_MODES, DEFAULT_PERMS } from '../public/agents-data.js'

const KNOWN = new Set(AGENTS.map(a => a.id))
export const home = () => process.env.AGENT_OFFICE_HOME || path.join(os.homedir(), '.agent-office')
export const agentsFile = () => path.join(home(), 'agents.json')

export function readOverrides() {
  try {
    const data = JSON.parse(fs.readFileSync(agentsFile(), 'utf8'))
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
    const out = {}
    for (const [id, v] of Object.entries(data)) if (v && typeof v === 'object' && !Array.isArray(v) && KNOWN.has(id)) out[id] = sanitize(v) // bilinmeyen kimlikler (ör. kaldırılan exec-2) atılır
    if (out['exec-1']?.role === 'Yönetici') delete out['exec-1'].role // eski varsayılan rol yeni 'Ana Agent' rolünü ezmesin
    return out
  } catch {
    return {}
  }
}

export function writeOverrides(map) {
  fs.mkdirSync(home(), { recursive: true })
  const tmp = agentsFile() + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(map, null, 2) + '\n')
  fs.renameSync(tmp, agentsFile())
}

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max) : '')

// Yetki ayarı: bilinmeyen araç/durum/model atılır, eksik olan varsayılana düşer
export function sanitizePerms(p) {
  if (!p || typeof p !== 'object') return undefined
  const tools = {}
  for (const { id } of TOOL_LIST) tools[id] = TOOL_STATES.includes(p.tools?.[id]) ? p.tools[id] : DEFAULT_PERMS.tools[id]
  const cwd = clean(p.cwd, 300)
  const model = MODELS.includes(p.model) ? p.model : ''
  const mode = PERM_MODES.includes(p.mode) ? p.mode : 'manual'
  return { tools, cwd, model, mode }
}

// { name?, role?, perms? } → temizlenmiş değer
export function sanitize(input) {
  const out = {}
  const name = clean(input?.name, 20)
  const role = clean(input?.role, 28)
  if (name) out.name = name
  if (role) out.role = role
  const perms = sanitizePerms(input?.perms)
  if (perms) out.perms = perms
  return out
}

// Ajanın etkin yetkileri (varsayılan + kayıtlı)
export function effectivePerms(id) {
  return sanitizePerms(readOverrides()[id]?.perms ?? DEFAULT_PERMS)
}
