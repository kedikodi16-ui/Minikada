// Ajan listesi (roster): varsayılan 24 ajan + kullanıcının eklediği/sildiği ajanlar. Sunucu ve tarayıcı AYNI mantığı kullanır;
// kayıt: ~/.agent-office/roster.json = { added: [{id,name,roleId,room,desk,color}], removed: [id] }.
// Yeni ajan, rolünün bölümünde boş bir masaya (ya da planda boş duran koltuklara) oturur; sınır yalnızca boş koltuk sayısıdır.
import { AGENTS, DEFAULT_PERMS } from './agents-data.js'
import { SEATS } from './layout.js'

export const ZONE_ACCENT = { research: [0x4aa8ff, 'Araştırma'], dev: [0x4cc38a, 'Yazılım'], writing: [0xffa94d, 'Yazı'], review: [0xb48cf2, 'Denetim'] }
export const NAMES = ['Işık', 'Ateş', 'Bulut', 'Çınar', 'Deniz', 'Ege', 'Fırtına', 'Gökçe', 'Hilal', 'İlke', 'Kaya', 'Lale', 'Mavi', 'Nehir', 'Orman', 'Pınar', 'Rüzgâr', 'Su', 'Toprak', 'Umut', 'Vadi', 'Yıldız', 'Zeytin', 'Alev', 'Bora', 'Cemre', 'Derya', 'Ebru', 'Fidan', 'Güneş']

// zonun mevcut koltuklarına en yakın boş (spare) koltuğu zonun listesine taşıyıp `desk` dizinini geçerli yapar
export function ensureSeat(room, desk) {
  const list = (SEATS[room] ??= [])
  while (list.length <= desk) {
    if (!SEATS.spare.length) return false
    const c = list.length ? [list.reduce((s, p) => s + p.x, 0) / list.length, list.reduce((s, p) => s + p.z, 0) / list.length] : [SEATS.spare[0].x, SEATS.spare[0].z]
    let bi = 0, bd = Infinity
    SEATS.spare.forEach((s, i) => { const d = Math.hypot(s.x - c[0], s.z - c[1]); if (d < bd) { bd = d; bi = i } })
    list.push(SEATS.spare.splice(bi, 1)[0])
  }
  return true
}
export function freeDesk(room) {
  const used = new Set(AGENTS.filter(a => a.room === room).map(a => a.desk))
  const n = SEATS[room]?.length ?? 0
  for (let i = 0; i < n; i++) if (!used.has(i)) return i
  return SEATS.spare.length ? n : null
}
export const freeSeatCount = room => { const used = AGENTS.filter(a => a.room === room).length; return (SEATS[room]?.length ?? 0) - used + SEATS.spare.length }
export const nextId = room => { let n = 1; while (AGENTS.some(a => a.id === `${room}-${n}`)) n++; return `${room}-${n}` }
export function pickName() { return NAMES.find(n => !AGENTS.some(a => a.name === n)) ?? `Ajan ${AGENTS.length + 1}` }
export function pickColor(room) {
  const base = ZONE_ACCENT[room]?.[0] ?? 0x8e97a8, n = AGENTS.filter(a => a.room === room).length
  const k = 0.82 + ((n * 37) % 11) / 30 // açık/koyu tonlar
  const ch = s => Math.max(0, Math.min(255, Math.round(((base >> s) & 255) * k)))
  return (ch(16) << 16) | (ch(8) << 8) | ch(0)
}

// kayıttaki ajanı AGENTS'a ekle (rol adı/ikonu `role` ile; yoksa istemci sonradan doldurur)
export function addRecord(rec, role) {
  if (AGENTS.some(a => a.id === rec.id)) return null
  if (!ensureSeat(rec.room, rec.desk)) return null
  const a = { id: rec.id, name: rec.name, role: role?.name ?? '', icon: role?.icon ?? '🧑', roleId: rec.roleId, room: rec.room, color: rec.color, desk: rec.desk, added: true, perms: structuredClone(DEFAULT_PERMS) }
  AGENTS.push(a)
  return a
}
export function applyRoster(r, roleOf = () => null) {
  const removed = new Set(r?.removed ?? [])
  for (let i = AGENTS.length - 1; i >= 0; i--) if (removed.has(AGENTS[i].id) && !AGENTS[i].main) AGENTS.splice(i, 1)
  for (const rec of r?.added ?? []) addRecord(rec, roleOf(rec.roleId))
}
