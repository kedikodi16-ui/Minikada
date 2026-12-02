// Gezinme: robotlar kat planından (layout.js + collision.js) otomatik üretilen ızgarada A* ile yürür.
// Elle düğüm/kenar yazılmaz: duvar, kapı ve mobilya engelleri robot yarıçapı kadar şişirilir, yol bu engellerden geçmez.
// `route(a, b)` düğüm kimliği listesi döndürür (kimlikler `nodes` haritasında konuma çözülür); yol üstü düğümler `w:x,z` olarak eklenir.
import { FLOOR, SEATS, PLAN } from './layout.js'
import { AGENTS } from './agents.js'
import { obstacleRects } from './collision.js'

export const nodes = new Map() // id -> [x, z]
const N = (id, x, z) => { nodes.set(id, [x, z]); return id }

export const ROBOT_R = 0.32 // yürüyüş payı (gövde yarıçapı)

// ---- koltuklar: ajan, planda işaretli sandalye noktasında oturur (SEATS[oda][desk]) ----
export const seatYaw = new Map() // ajan kimliği -> oturanın baktığı yön
export function registerSeat(a) {
  const s = SEATS[a.room]?.[a.desk]
  if (s) { N(`seat:${a.id}`, s.x, s.z); seatYaw.set(a.id, s.ry) }
}
AGENTS.forEach(registerSeat)

// ---- duruş noktaları: face = bakış açısı (0 = güney/+z, π = kuzey, π/2 = doğu, -π/2 = batı) ----
const P = PLAN.spots
const S = (sp, extra = {}) => { N(sp.id, sp.x, sp.z); return { id: sp.id, node: sp.id, face: sp.face, ...(sp.sit ? { sit: true } : {}), ...extra } }
export const SPOTS = {
  lunch: P.lunch.map(s => S(s)),
  coffee: P.coffee.map(s => S(s)),
  smoke: P.smoke.map(s => S(s)),
  game: P.game.map(s => S(s, { anim: 'drink' })), // işbirliği alanında koltuklarda sohbet
  wc: [], // ızgara kurulunca doldurulur
}

// ---- engel ızgarası ----
const CELL = 0.25
const GX0 = -1, GZ0 = -1, GX1 = FLOOR.w + 1, GZ1 = FLOOR.d + 4
const NX = Math.ceil((GX1 - GX0) / CELL), NZ = Math.ceil((GZ1 - GZ0) / CELL)
const blocked = new Uint8Array(NX * NZ)
const cx = x => Math.floor((x - GX0) / CELL), cz = z => Math.floor((z - GZ0) / CELL)
const px = i => GX0 + (i + 0.5) * CELL, pz = j => GZ0 + (j + 0.5) * CELL
const inGrid = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ
export const navRects = () => obstacleRects({ stools: false })
{
  const ex = PLAN.entrance.x
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = px(i), z = pz(j)
    const inside = x > 0 && x < FLOOR.w && z > 0 && z < FLOOR.d
    const porch = Math.abs(x - ex) < 6 && z >= FLOOR.d && z < FLOOR.d + 3.5 // girişin önü (sigara)
    if (!inside && !porch) blocked[j * NX + i] = 1
  }
  for (const [x0, z0, x1, z1] of navRects()) {
    const i0 = cx(x0 - ROBOT_R), i1 = cx(x1 + ROBOT_R), j0 = cz(z0 - ROBOT_R), j1 = cz(z1 + ROBOT_R)
    for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) {
      const x = px(i), z = pz(j)
      if (x > x0 - ROBOT_R && x < x1 + ROBOT_R && z > z0 - ROBOT_R && z < z1 + ROBOT_R) blocked[j * NX + i] = 1
    }
  }
}
// giriş önünden ulaşılabilen hücreler (binanın dışında kalan boşluklar/kapalı odalar yürünemez sayılır)
const reach = new Uint8Array(NX * NZ)
{
  const sp = SPOTS.smoke[0], st = []
  const [sx0, sz0] = nodes.get(sp.node)
  const s0 = cz(sz0) * NX + cx(sx0)
  if (!blocked[s0]) { reach[s0] = 1; st.push(s0) }
  while (st.length) {
    const u = st.pop(), ui = u % NX, uj = (u / NX) | 0
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const vi = ui + di, vj = uj + dj
      if (!inGrid(vi, vj)) continue
      const v = vj * NX + vi
      if (!blocked[v] && !reach[v]) { reach[v] = 1; st.push(v) }
    }
  }
  for (let k = 0; k < blocked.length; k++) if (!reach[k]) blocked[k] = 1
}
export const isFree = (x, z) => { const i = cx(x), j = cz(z); return inGrid(i, j) && !blocked[j * NX + i] }

// konuma en yakın serbest hücre (en çok ~2 m)
function freeCell(x, z) {
  const i0 = cx(x), j0 = cz(z)
  if (inGrid(i0, j0) && !blocked[j0 * NX + i0]) return [i0, j0]
  let best = null, bd = Infinity
  const r = Math.ceil(2 / CELL)
  for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    const i = i0 + di, j = j0 + dj
    if (!inGrid(i, j) || blocked[j * NX + i]) continue
    const d = di * di + dj * dj
    if (d < bd) { bd = d; best = [i, j] }
  }
  return best
}
export const freePoint = (x, z) => { const c = freeCell(x, z); return c ? [px(c[0]), pz(c[1])] : null }

// ---- tuvalet noktaları: klozet/lavabonun yanında ulaşılabilir serbest bir nokta ----
{
  const stand = (o, id) => {
    for (const d of [0.8, 1.0, 0.65, 1.3, 1.7, 2.1]) for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d
      if (isFree(x, z)) { N(id, x, z); return { id, node: id, face: Math.atan2(o.x - x, o.z - z) } }
    }
    return null
  }
  const groups = {}
  P.toilets.forEach((t, i) => { const s = stand(t, `wc:${t.g}:t${i}`); if (s) (groups[t.g] ??= { toilets: [], sinks: [] }).toilets.push(s) })
  P.sinks.forEach((t, i) => { const s = stand(t, `wc:${t.g}:s${i}`); if (s) (groups[t.g] ??= { toilets: [], sinks: [] }).sinks.push(s) })
  for (const [g, v] of Object.entries(groups)) if (v.toilets.length && v.sinks.length) SPOTS.wc.push({ room: g, ...v })
}

// ---- A* ----
const SQ2 = Math.SQRT2
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, SQ2], [1, -1, SQ2], [-1, 1, SQ2], [-1, -1, SQ2]]
const gS = new Float32Array(NX * NZ), prev = new Int32Array(NX * NZ), seen = new Uint32Array(NX * NZ), closed = new Uint32Array(NX * NZ)
let stamp = 0
function astar(a, b) {
  stamp++
  const heap = [] // [f, idx]
  const push = (f, idx) => { heap.push([f, idx]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break;[heap[p], heap[c]] = [heap[c], heap[p]]; c = p } }
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break;[heap[m], heap[c]] = [heap[c], heap[m]]; c = m } } return top }
  const [bi, bj] = b
  const h = (i, j) => { const dx = Math.abs(i - bi), dz = Math.abs(j - bj); return Math.max(dx, dz) + (SQ2 - 1) * Math.min(dx, dz) }
  const s = a[1] * NX + a[0]
  gS[s] = 0; seen[s] = stamp; prev[s] = -1
  push(h(a[0], a[1]), s)
  const goal = bj * NX + bi
  while (heap.length) {
    const [, u] = pop()
    if (closed[u] === stamp) continue
    closed[u] = stamp
    if (u === goal) { const out = []; for (let c = u; c !== -1; c = prev[c]) out.push([c % NX, (c / NX) | 0]); return out.reverse() }
    const ui = u % NX, uj = (u / NX) | 0
    for (const [di, dj, w] of NB) {
      const vi = ui + di, vj = uj + dj
      if (!inGrid(vi, vj)) continue
      const v = vj * NX + vi
      if (blocked[v] || closed[v] === stamp) continue
      if (di && dj && (blocked[uj * NX + vi] || blocked[vj * NX + ui])) continue // köşe kesme yok
      const g = gS[u] + w
      if (seen[v] !== stamp || g < gS[v]) { gS[v] = g; seen[v] = stamp; prev[v] = u; push(g + h(vi, vj), v) }
    }
  }
  return null
}
// iki hücre merkezi arasında engelsiz düz çizgi mi
function los(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) * 2)
  for (let t = 0; t <= n; t++) {
    const i = Math.round(a[0] + (dx * t) / n), j = Math.round(a[1] + (dz * t) / n)
    if (blocked[j * NX + i]) return false
    // çapraz geçişte iki komşu hücre de açık olmalı (ince duvar köşesinden sızmasın)
    const i2 = Math.floor(a[0] + (dx * t) / n + 0.5), j2 = Math.floor(a[1] + (dz * t) / n)
    if (inGrid(i2, j2) && blocked[j2 * NX + i2] && blocked[j * NX + i]) return false
  }
  return true
}

const cache = new Map()
const wid = (i, j) => `w:${px(i).toFixed(2)},${pz(j).toFixed(2)}`
export function route(from, to) {
  if (from === to) return [from]
  const key = from + '>' + to
  if (cache.has(key)) return cache.get(key)
  const A = nodes.get(from), B = nodes.get(to)
  let res = null
  if (A && B) {
    const ca = freeCell(A[0], A[1]), cb = freeCell(B[0], B[1])
    if (ca && cb) {
      const cells = ca[0] === cb[0] && ca[1] === cb[1] ? [ca] : astar(ca, cb)
      if (cells) {
        // en uzak görünür noktaya atlayan düzleştirme
        const pts = [cells[0]]
        let i = 0
        while (i < cells.length - 1) {
          let j = cells.length - 1
          while (j > i + 1 && !los(cells[i], cells[j])) j--
          pts.push(cells[j]); i = j
        }
        res = [from]
        for (const [ci, cj] of pts) { const id = wid(ci, cj); N(id, px(ci), pz(cj)); if (res[res.length - 1] !== id) res.push(id) }
        res.push(to)
      }
    }
  }
  cache.set(key, res)
  return res
}
