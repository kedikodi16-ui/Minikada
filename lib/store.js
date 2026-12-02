// Ajan adı/rol değişikliklerinin kalıcı saklandığı yer: ~/.agent-office/agents.json
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { AGENTS, TOOL_LIST, TOOL_STATES, MODELS, PERM_MODES, DEFAULT_PERMS, DEFAULT_ROLES, ROLE_ZONES } from '../public/agents-data.js'

const known = id => AGENTS.some(a => a.id === id)
export const home = () => process.env.AGENT_OFFICE_HOME || path.join(os.homedir(), '.agent-office')
export const agentsFile = () => path.join(home(), 'agents.json')

export function readOverrides() {
  try {
    const data = JSON.parse(fs.readFileSync(agentsFile(), 'utf8'))
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
    const out = {}
    for (const [id, v] of Object.entries(data)) if (v && typeof v === 'object' && !Array.isArray(v) && known(id)) out[id] = sanitize(v) // bilinmeyen kimlikler (ör. kaldırılan exec-2) atılır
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

// ---- roller: ~/.agent-office/roles.json = { id: { name, icon, zone, instructions } } (varsayılan rollerin üzerine yazar; yeni roller buraya eklenir) ----
export const rolesFile = () => path.join(home(), 'roles.json')
const ID_RE = /^[a-z0-9][a-z0-9-]{1,39}$/
export const isRoleId = v => typeof v === 'string' && ID_RE.test(v)
const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/\r\n?/g, '\n').trim().slice(0, max) : '')
export function sanitizeRole(r) {
  const out = {}
  const name = clean(r?.name, 24); if (name) out.name = name
  const icon = [...clean(r?.icon, 8)].slice(0, 2).join(''); if (icon) out.icon = icon
  if (ROLE_ZONES.includes(r?.zone)) out.zone = r.zone
  if (typeof r?.instructions === 'string') out.instructions = text(r.instructions, 2000)
  return out
}
export function readRoleFileMap() { return readRoleFile() }
function readRoleFile() {
  try { const d = JSON.parse(fs.readFileSync(rolesFile(), 'utf8')); if (d && typeof d === 'object' && !Array.isArray(d)) { const o = {}; for (const [id, v] of Object.entries(d)) if (isRoleId(id) && v && typeof v === 'object') o[id] = sanitizeRole(v); return o } } catch {}
  return {}
}
export function writeRoleFile(map) { fs.mkdirSync(home(), { recursive: true }); const t = rolesFile() + '.tmp'; fs.writeFileSync(t, JSON.stringify(map, null, 2) + '\n'); fs.renameSync(t, rolesFile()) }
// Tüm roller: varsayılanlar (+ kullanıcı değişiklikleri) ve özel roller
export function readRoles() {
  const file = readRoleFile(), seen = new Set(), out = []
  for (const d of DEFAULT_ROLES) { seen.add(d.id); out.push({ ...d, ...file[d.id], zone: d.main ? d.zone : (file[d.id]?.zone ?? d.zone), builtin: true, edited: !!file[d.id] }) }
  for (const [id, r] of Object.entries(file)) if (!seen.has(id) && r.name) out.push({ id, name: r.name, icon: r.icon ?? '🧑‍💻', zone: r.zone ?? 'research', instructions: r.instructions ?? '', builtin: false })
  return out
}
export const roleById = id => readRoles().find(r => r.id === id)
// Ajanın etkin rolü: kayıtlı roleId → varsayılan roleId
export function roleOfAgent(agentId) {
  const base = AGENTS.find(a => a.id === agentId)
  const id = readOverrides()[agentId]?.roleId ?? base?.roleId
  return roleById(id) ?? roleById(base?.roleId)
}

// { name?, role?, roleId?, perms? } → temizlenmiş değer
export function sanitize(input) {
  const out = {}
  const name = clean(input?.name, 20)
  const role = clean(input?.role, 28)
  if (name) out.name = name
  if (role) out.role = role
  const perms = sanitizePerms(input?.perms)
  if (perms) out.perms = perms
  if (isRoleId(input?.roleId)) out.roleId = input.roleId
  return out
}

// Ajanın etkin yetkileri (varsayılan + kayıtlı)
export function effectivePerms(id) {
  return sanitizePerms(readOverrides()[id]?.perms ?? DEFAULT_PERMS)
}

// ---- ajan listesi: ~/.agent-office/roster.json = { added: [{id,name,roleId,room,desk,color}], removed: [id] } ----
export const rosterFile = () => path.join(home(), 'roster.json')
export function readRoster() {
  try {
    const d = JSON.parse(fs.readFileSync(rosterFile(), 'utf8'))
    const added = (Array.isArray(d.added) ? d.added : []).filter(a => a && /^[a-z]+-\d{1,3}$/.test(a.id) && isRoleId(a.roleId) && ['research', 'dev', 'writing', 'review'].includes(a.room) && Number.isInteger(a.desk) && a.desk >= 0 && a.desk < 200)
      .map(a => ({ id: a.id, name: clean(a.name, 20) || a.id, roleId: a.roleId, room: a.room, desk: a.desk, color: Number.isInteger(a.color) ? a.color & 0xffffff : 0x8e97a8 }))
    const removed = (Array.isArray(d.removed) ? d.removed : []).filter(x => typeof x === 'string' && x !== 'exec-1').slice(0, 200)
    return { added, removed }
  } catch { return { added: [], removed: [] } }
}
export function writeRoster(r) {
  fs.mkdirSync(home(), { recursive: true })
  const tmp = rosterFile() + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(r, null, 2) + '\n')
  fs.renameSync(tmp, rosterFile())
}
export const cleanName = v => clean(v, 20)
