// Ajan adı/rol değişikliklerinin kalıcı saklandığı yer: ~/.agent-office/agents.json
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const home = () => process.env.AGENT_OFFICE_HOME || path.join(os.homedir(), '.agent-office')
export const agentsFile = () => path.join(home(), 'agents.json')

export function readOverrides() {
  try {
    const data = JSON.parse(fs.readFileSync(agentsFile(), 'utf8'))
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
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

// { name?, role? } → temizlenmiş değer; boşsa undefined
export function sanitize(input) {
  const out = {}
  const name = clean(input?.name, 20)
  const role = clean(input?.role, 28)
  if (name) out.name = name
  if (role) out.role = role
  return out
}
