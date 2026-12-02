// Gezinme grafiği: robotlar yalnızca bu düğümler arasındaki düz çizgilerde yürür.
// Düğüm/kenar konumları layout.js ile uyumludur; `node scripts/check-nav.mjs` duvar ve mobilyayla çakışmayı denetler.
import { DESKS, COL_X, ROW_Z, LANE_Z } from './layout.js'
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
const PI = Math.PI

// ---- koridor şeridi ----
const laneXs = [1, 4.5, 7, 15.5, 24.5, 25, 29.5, 39, 50.85, 55, 62]
laneXs.forEach(x => N(`L${x}`, x, LANE_Z))
chain(laneXs.map(x => `L${x}`))
const door = (id, x, z, lane) => { N(id, x, z); E(id, `L${lane}`); return id }

// ---- Şef odası (kapı 4.5,9) ----
door('door:exec', 4.5, 9, 4.5)
N('h:exec', 4.5, 7.8); E('door:exec', 'h:exec')
{
  const a = AGENTS.find(a => a.room === 'exec'), [x, z] = DESKS.exec[a.desk]
  N(`seat:${a.id}`, x, z - 1.0); N(`x1:${a.id}`, x + 1.7, z - 1.0); N(`x2:${a.id}`, x + 1.7, 7.2)
  chain([`seat:${a.id}`, `x1:${a.id}`, `x2:${a.id}`, 'h:exec'])
}

// ---- mutfak (kapı 39,9) ----
door('door:kitchen', 39, 9, 39)
N('k:hub', 39, 7.6); N('k:Kn', 39, 2.8); chain(['door:kitchen', 'k:hub', 'k:Kn'])
N('k:s1a', 35.0, 6.8); N('k:stool1', 35.0, 5.0); chain(['k:hub', 'k:s1a', 'k:stool1'])
N('k:s2a', 38.0, 6.8); N('k:stool2', 38.0, 5.0); chain(['k:hub', 'k:s2a', 'k:stool2'])
N('k:A2', 36.0, 2.0); N('k:A1', 34.2, 2.0); chain(['k:Kn', 'k:A2', 'k:A1'])
N('k:B1', 41.6, 2.0); N('k:B2', 43.6, 2.0); chain(['k:Kn', 'k:B1', 'k:B2'])

// ---- tuvaletler (kapı güneyde, koridora açılır) ----
const WCS = [{ i: 1, x0: 22 }, { i: 2, x0: 27 }]
for (const { i, x0 } of WCS) {
  const p = `wc${i}`
  door(`${p}:door`, x0 + 2.5, 9, x0 + 2.5)
  N(`${p}:hub`, x0 + 2.5, 7.6); N(`${p}:mid`, x0 + 2.5, 3.7); chain([`${p}:door`, `${p}:hub`, `${p}:mid`])
  N(`${p}:t1`, x0 + 1.7, 2.6); N(`${p}:t2`, x0 + 1.7, 4.8); N(`${p}:s1`, x0 + 3.3, 2.6); N(`${p}:s2`, x0 + 3.3, 4.8)
  for (const k of ['t1', 't2', 's1', 's2']) E(`${p}:mid`, `${p}:${k}`)
}

// ---- resepsiyon (kapı 7,14) ----
door('door:rec', 7, 14, 7)
N('r:0', 7, 15.5); N('r:1', 7, 26); N('r:2', 13, 26); N('door:RL', 14, 26); N('l:W', 15.5, 26)
chain(['door:rec', 'r:0', 'r:1', 'r:2', 'door:RL', 'l:W'])

// ---- lounge (kapı 25,14) ----
door('door:lounge', 25, 14, 25)
N('l:0', 25, 15.2); N('l:1', 24.5, 19.0); N('l:2', 24.5, 26.0); chain(['door:lounge', 'l:0', 'l:1', 'l:2'])
E('l:W', 'l:2')
// bilardo 1 (20.5,22) ve 2 (28.5,22)
N('p1N', 20.5, 20.2); N('p1E', 22.7, 22); N('p1S', 20.5, 23.8); N('p1W', 18.3, 22); N('p1w', 18.3, 19.6)
E('l:1', 'p1N'); E('l:1', 'p1E'); E('l:2', 'p1S'); chain(['p1N', 'p1w', 'p1W'])
N('p2N', 28.5, 20.2); N('p2W', 26.3, 22); N('p2S', 28.5, 23.8); N('p2E', 30.7, 22); N('p2e', 30.7, 19.6)
E('l:1', 'p2N'); E('l:1', 'p2W'); E('l:2', 'p2S'); chain(['p2N', 'p2e', 'p2E'])
// langırt (30.2,32.5)
N('fW', 28.4, 32.5); N('fE', 32.0, 32.5); N('f0', 26.5, 30.5); N('f1', 32.0, 30.2)
E('l:2', 'f0'); E('f0', 'fW'); chain(['f0', 'f1', 'fE'])
// bar tabureleri (31.2/33/34.8, 17.8)
N('b0', 28.6, 18.6); E('l:1', 'b0')
for (const [k, x] of [['1', 31.2], ['2', 33.0], ['3', 34.8]]) { N(`ba${k}`, x, 19.3); N(`bs${k}`, x, 17.8); E(`ba${k}`, `bs${k}`) }
chain(['b0', 'ba1', 'ba2', 'ba3'])
// açık ofise geçit (36,26)
N('l:E', 34.6, 26); N('door:LO', 36, 26); E('l:2', 'l:E'); E('l:E', 'door:LO')

// ---- açık ofis: 3 sıra × 8 sütun ----
const AISLE = ROW_Z.map(z => z - 2.6)
const GAP = k => 38.45 + 3.1 * k // k=0: ilk masanın solu … k=i+1: i. masanın sağı
for (let r = 0; r < 3; r++) for (let k = 0; k <= 7; k++) N(`g${r}:${k}`, GAP(k), AISLE[r])
for (let r = 0; r < 3; r++) chain(Array.from({ length: 8 }, (_, k) => `g${r}:${k}`))
const W = [15.4, 21.4, 26.0, 27.4].map((z, i) => N(`w${i}`, 37.5, z))
chain(W)
E('w0', 'g0:0'); E('w1', 'g1:0'); E('w3', 'g2:0')
E('door:LO', 'w2')
door('door:office', 50.85, 14, 50.85); E('door:office', 'g0:4')
for (const [row, dept] of [[0, 'research'], [1, 'dev']].concat([[2, 'writing'], [2, 'review']])) {
  AGENTS.filter(a => a.room === dept).forEach(a => {
    const [x, z] = DESKS[dept][a.desk]
    const i = COL_X.indexOf(x)
    const k = i === 7 ? 7 : i + 1 // son masa: soldaki boşluk
    N(`seat:${a.id}`, x, z - 1.0); N(`side:${a.id}`, GAP(k), z - 1.0)
    chain([`seat:${a.id}`, `side:${a.id}`, `g${row}:${k}`])
  })
}

// ---- batı terası (kapı 0,11.5) ----
N('door:tr', 0, LANE_Z); E('door:tr', 'L1')
N('tr:in', -1.8, LANE_Z); E('door:tr', 'tr:in')
const TR = [['1', -4.7, 10.2], ['2', -2.5, 10.2], ['3', -4.7, 12.8], ['4', -2.5, 12.8]]
for (const [k, x, z] of TR) { N(`tr:${k}`, x, z); E('tr:in', `tr:${k}`) }

// ---- noktalar: face = bakış açısı (0 = güney/+z, π = kuzey, π/2 = doğu, -π/2 = batı) ----
export const SPOTS = {
  lunch: [
    { id: 'k:stool1', node: 'k:stool1', face: PI / 2, sit: true },
    { id: 'k:stool2', node: 'k:stool2', face: -PI / 2, sit: true },
    { id: 'k:A1', node: 'k:A1', face: PI }, { id: 'k:A2', node: 'k:A2', face: PI },
    { id: 'k:B1', node: 'k:B1', face: PI }, { id: 'k:B2', node: 'k:B2', face: PI },
    { id: 'bs1', node: 'bs1', face: PI, sit: true }, { id: 'bs2', node: 'bs2', face: PI, sit: true }, { id: 'bs3', node: 'bs3', face: PI, sit: true },
  ],
  coffee: [{ id: 'k:B1', node: 'k:B1', face: PI }, { id: 'k:B2', node: 'k:B2', face: PI }, { id: 'k:A2', node: 'k:A2', face: PI }],
  smoke: [
    { id: 'tr:1', node: 'tr:1', face: PI / 2 }, { id: 'tr:2', node: 'tr:2', face: -PI / 4 },
    { id: 'tr:3', node: 'tr:3', face: PI * 0.75 }, { id: 'tr:4', node: 'tr:4', face: -PI / 2 },
  ],
  wc: WCS.map(({ i }) => ({
    room: i,
    toilets: [{ id: `wc${i}:t1`, node: `wc${i}:t1`, face: -PI / 2 }, { id: `wc${i}:t2`, node: `wc${i}:t2`, face: -PI / 2 }],
    sinks: [{ id: `wc${i}:s1`, node: `wc${i}:s1`, face: PI / 2 }, { id: `wc${i}:s2`, node: `wc${i}:s2`, face: PI / 2 }],
  })),
  game: [ // bilardo ve langırt
    { id: 'p1N', node: 'p1N', face: 0 }, { id: 'p1S', node: 'p1S', face: PI }, { id: 'p1E', node: 'p1E', face: -PI / 2 }, { id: 'p1W', node: 'p1W', face: PI / 2 },
    { id: 'p2N', node: 'p2N', face: 0 }, { id: 'p2S', node: 'p2S', face: PI }, { id: 'p2E', node: 'p2E', face: -PI / 2 }, { id: 'p2W', node: 'p2W', face: PI / 2 },
    { id: 'fW', node: 'fW', face: PI / 2 }, { id: 'fE', node: 'fE', face: -PI / 2 },
  ],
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
export const edges = () => { const out = []; for (const [a, l] of adj) for (const [b] of l) if (a < b) out.push([a, b]); return out }
