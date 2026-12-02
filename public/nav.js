// Gezinme grafiği: robotlar yalnızca bu düğümler arasındaki düz çizgilerde yürür.
// Çizgiler duvar, masa ve mobilyadan geçmeyecek şekilde elle seçilmiştir.
import { DESKS } from './layout.js'
import { AGENTS } from './agents.js'

export const nodes = new Map() // id -> [x, z]
const adj = new Map()
const N = (id, x, z) => { nodes.set(id, [x, z]); if (!adj.has(id)) adj.set(id, []); return id }
const E = (a, b) => {
  const [ax, az] = nodes.get(a), [bx, bz] = nodes.get(b)
  const d = Math.hypot(ax - bx, az - bz)
  adj.get(a).push([b, d]); adj.get(b).push([a, d])
}
const chain = ids => { for (let i = 1; i < ids.length; i++) E(ids[i - 1], ids[i]) }

// ---- koridor şeridi (z = 14) ----
const LANE_Z = 14
const laneXs = [1, 4, 7, 12, 21, 29, 34, 36, 40]
laneXs.forEach(x => N(`L${x}`, x, LANE_Z))
chain(laneXs.map(x => `L${x}`))

// ---- üst odalar: kapı z=12, ortak koridor z=11 ----
const TOP = { research: 7, dev: 21, writing: 34 }
const HUB_Z = 11.0
for (const [room, doorX] of Object.entries(TOP)) {
  const desks = DESKS[room]
  const gapOf = ([x, z]) => {
    const row = desks.filter(d => d[1] === z).map(d => d[0]).sort((a, b) => a - b)
    const i = row.indexOf(x)
    return i < row.length - 1 ? (x + row[i + 1]) / 2 : (row[i - 1] + x) / 2
  }
  const gaps = [...new Set(desks.map(gapOf))].sort((a, b) => a - b)
  gaps.forEach(gx => N(`h:${room}:${gx}`, gx, HUB_Z))
  chain(gaps.map(gx => `h:${room}:${gx}`))
  N(`door:${room}`, doorX, 12)
  E(`door:${room}`, `h:${room}:${doorX}`)
  E(`door:${room}`, `L${doorX}`)
  AGENTS.filter(a => a.room === room).forEach(a => {
    const d = desks[a.desk]
    const gx = gapOf(d)
    N(`seat:${a.id}`, d[0], d[1] - 1.0)
    N(`side:${a.id}`, gx, d[1] - 1.0)
    E(`seat:${a.id}`, `side:${a.id}`)
    E(`side:${a.id}`, `h:${room}:${gx}`)
  })
}

// ---- denetim odası (kapı 12,16) ----
N('door:review', 12, 16); E('door:review', 'L12')
N('h:review', 12, 17.2); E('door:review', 'h:review')
for (const a of AGENTS.filter(a => a.room === 'review')) {
  const [x, z] = DESKS.review[a.desk]
  N(`seat:${a.id}`, x, z - 1.0)
  if (x === 12) E(`seat:${a.id}`, 'h:review')
  else { N(`side:${a.id}`, x, 17.2); E(`seat:${a.id}`, `side:${a.id}`); E(`side:${a.id}`, 'h:review') }
}

// ---- yönetici odası (kapı 29,16) ----
N('door:exec', 29, 16); E('door:exec', 'L29')
N('h:exec', 29, 17.0); E('door:exec', 'h:exec')
for (const a of AGENTS.filter(a => a.room === 'exec')) {
  const [x, z] = DESKS.exec[a.desk]
  N(`seat:${a.id}`, x, z - 1.0)
  if (a.desk === 0) E(`seat:${a.id}`, 'h:exec')
  else {
    N(`x1:${a.id}`, 30.8, z - 1.0); N(`x2:${a.id}`, 30.8, 17.7)
    chain([`seat:${a.id}`, `x1:${a.id}`, `x2:${a.id}`, 'h:exec'])
  }
}

// ---- mutfak (kapı 36,16) ----
N('door:kitchen', 36, 16); E('door:kitchen', 'L36')
N('k:hub', 36, 17.3); E('door:kitchen', 'k:hub')
N('k:A', 33.7, 17.5); E('k:hub', 'k:A')          // tezgah (kuzey duvarı, sol)
N('k:B', 37.9, 17.6); E('k:hub', 'k:B')          // mikrodalga
N('k:C', 39.0, 17.6); E('k:B', 'k:C')            // kahve makinesi
N('k:s1side', 34.2, 18.0); N('k:stool1', 34.2, 19.2); chain(['k:hub', 'k:s1side', 'k:stool1'])
N('k:s2side', 37.0, 18.0); N('k:stool2', 37.0, 19.2); chain(['k:hub', 'k:s2side', 'k:stool2'])
N('k:P1', 38.0, 18.3); N('k:P2', 38.0, 20.6); chain(['k:hub', 'k:P1', 'k:P2'])
N('k:W1', 34.0, 20.8); E('k:P2', 'k:W1')
N('k:E', 33.0, 20.1); E('k:W1', 'k:E')            // buzdolabı

// ---- tuvaletler (kapı kuzeyde, mutfağa açılır) ----
const WCS = [{ i: 1, base: 32, link: 'k:W1' }, { i: 2, base: 36, link: 'k:P2' }]
for (const { i, base, link } of WCS) {
  const p = `wc${i}`
  N(`${p}:door`, base + 2, 22); E(`${p}:door`, link)
  N(`${p}:hub`, base + 2, 23.2); E(`${p}:door`, `${p}:hub`)
  N(`${p}:t1`, base + 1.7, 24.2); E(`${p}:hub`, `${p}:t1`)
  N(`${p}:mid`, base + 2.2, 25.2); E(`${p}:hub`, `${p}:mid`)
  N(`${p}:t2`, base + 1.7, 26.2); E(`${p}:mid`, `${p}:t2`)
  N(`${p}:s1`, base + 2.7, 24.2); E(`${p}:hub`, `${p}:s1`)
  N(`${p}:s2`, base + 2.7, 26.0); E(`${p}:mid`, `${p}:s2`)
}

// ---- teras (kapı 40,14) ----
N('tr:door', 40, 14); E('tr:door', 'L40')
N('tr:in', 41.6, 14); E('tr:door', 'tr:in')
N('tr:1', 42.6, 13.0); N('tr:2', 44.6, 13.0); N('tr:3', 42.6, 15.0); N('tr:4', 44.6, 15.0)
E('tr:in', 'tr:1'); E('tr:in', 'tr:3'); E('tr:in', 'tr:2'); E('tr:in', 'tr:4')

// ---- noktalar: face = bakış açısı (0 = güney/+z, π = kuzey, π/2 = doğu, -π/2 = batı) ----
const PI = Math.PI
export const SPOTS = {
  lunch: [
    { id: 'k:stool1', node: 'k:stool1', face: PI / 2, sit: true },
    { id: 'k:stool2', node: 'k:stool2', face: -PI / 2, sit: true },
    { id: 'k:A', node: 'k:A', face: PI },
    { id: 'k:B', node: 'k:B', face: PI },
    { id: 'k:C', node: 'k:C', face: PI },
    { id: 'k:E', node: 'k:E', face: 0 },
  ],
  coffee: [
    { id: 'k:C', node: 'k:C', face: PI },
    { id: 'k:B', node: 'k:B', face: PI },
  ],
  smoke: [
    { id: 'tr:1', node: 'tr:1', face: PI / 2 },
    { id: 'tr:2', node: 'tr:2', face: -PI / 4 },
    { id: 'tr:3', node: 'tr:3', face: PI / 2 },
    { id: 'tr:4', node: 'tr:4', face: PI * 0.75 },
  ],
  wc: WCS.map(({ i }) => ({
    room: i,
    toilets: [{ id: `wc${i}:t1`, node: `wc${i}:t1`, face: -PI / 2 }, { id: `wc${i}:t2`, node: `wc${i}:t2`, face: -PI / 2 }],
    sinks: [{ id: `wc${i}:s1`, node: `wc${i}:s1`, face: PI / 2 }, { id: `wc${i}:s2`, node: `wc${i}:s2`, face: PI / 2 }],
  })),
}

// ---- en kısa yol (Dijkstra) ----
export function route(from, to) {
  if (from === to) return [from]
  const dist = new Map([[from, 0]]), prev = new Map(), done = new Set()
  const open = [from]
  while (open.length) {
    open.sort((a, b) => dist.get(a) - dist.get(b))
    const u = open.shift()
    if (done.has(u)) continue
    done.add(u)
    if (u === to) break
    for (const [v, w] of adj.get(u)) {
      const nd = dist.get(u) + w
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, u); open.push(v) }
    }
  }
  if (!prev.has(to)) return null
  const path = [to]
  while (path[0] !== from) path.unshift(prev.get(path[0]))
  return path
}
