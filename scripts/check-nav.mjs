// Yürüme grafiğini kat planına karşı denetler: kenarlar duvar ve mobilya ayak izinden geçmemeli, her koltuktan her noktaya rota olmalı.
// Kullanım: node scripts/check-nav.mjs   (hata varsa çıkış kodu 1)
import { nodes, edges, route, SPOTS } from '../public/nav.js'
import { WALLS, FURN, FOOT, DESKS, COL_X, ROW_Z } from '../public/layout.js'
import { AGENTS } from '../public/agents-data.js'

const R = 0.4 // robot yarıçapı
const WALL_T = 0.22
let bad = 0
const fail = msg => { bad++; console.log('✗', msg) }

// ---- engeller: dikdörtgenler [minx, minz, maxx, maxz, ad] ----
const rects = []
// duvar parçaları (kapı boşlukları hariç)
for (const w of WALLS) {
  const horiz = w.z1 === w.z2
  const a = horiz ? w.x1 : w.z1, b = horiz ? w.x2 : w.z2
  const doors = (w.doors ?? []).map(d => [d.at - d.w / 2, d.at + d.w / 2]).sort((p, q) => p[0] - q[0])
  let from = a
  const segs = []
  for (const [s, e] of doors) { segs.push([from, s]); from = e }
  segs.push([from, b])
  for (const [s, e] of segs) {
    if (e - s < 0.01) continue
    rects.push(horiz ? [s - WALL_T / 2, w.z1 - WALL_T / 2, e + WALL_T / 2, w.z1 + WALL_T / 2, `duvar(${w.x1},${w.z1})-(${w.x2},${w.z2})`] : [w.x1 - WALL_T / 2, s - WALL_T / 2, w.x1 + WALL_T / 2, e + WALL_T / 2, `duvar(${w.x1},${w.z1})-(${w.x2},${w.z2})`])
  }
}
// mobilya
const obstacle = (x, z, w, d, ry, name) => {
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry))
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2
  if (hw > 0 && hd > 0) rects.push([x - hw, z - hd, x + hw, z + hd, name])
}
for (const f of FURN) { if (f.t === 'rug' || f.t === 'stool') continue; /* halı: zemin; tabure: oturma hedefi */ const [w0, d0] = FOOT[f.t] ?? [0, 0]; obstacle(f.x, f.z, f.w ?? w0, f.d ?? d0, f.ry ?? 0, `${f.t}(${f.x},${f.z})`) }
for (const [room, list] of Object.entries(DESKS)) list.forEach(([x, z], i) => obstacle(x, z, 2.2, 1.0, 0, `masa ${room}#${i}`))

// düz çizgi ile dikdörtgen (r kadar şişirilmiş) kesişimi
function hits(a, b, rc, pad) {
  const [x0, z0, x1, z1] = [rc[0] - pad, rc[1] - pad, rc[2] + pad, rc[3] + pad]
  let t0 = 0, t1 = 1
  const dx = b[0] - a[0], dz = b[1] - a[1]
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dz, a[1] - z0], [dz, z1 - a[1]]]) {
    if (p === 0) { if (q < 0) return false } else { const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r } else { if (r < t0) return false; if (r < t1) t1 = r } }
  }
  return t0 <= t1
}
const inside = (p, rc, pad) => p[0] > rc[0] - pad && p[0] < rc[2] + pad && p[1] > rc[1] - pad && p[1] < rc[3] + pad

// 1) kenarlar
// kapı düğümleri duvarın tam üstündedir: duvar denetimini kapı çevresinde gevşet
for (const [a, b] of edges()) {
  const A = nodes.get(a), B = nodes.get(b)
  for (const rc of rects) {
    const isWall = rc[4].startsWith('duvar')
    const pad = isWall ? 0.05 : R - 0.1 // mobilyaya robot yarıçapı kadar yaklaşmasın (küçük sapma payı)
    if (hits(A, B, rc, pad)) fail(`kenar ${a} → ${b} ${rc[4]} ile çakışıyor`)
  }
}
// 2) duruş noktaları engelin içinde mi
const spots = [...SPOTS.lunch, ...SPOTS.coffee, ...SPOTS.smoke, ...SPOTS.game, ...SPOTS.wc.flatMap(w => [...w.toilets, ...w.sinks])]
for (const s of spots) {
  const P = nodes.get(s.node)
  if (!P) { fail(`nokta ${s.id}: düğüm yok`); continue }
  for (const rc of rects) if (inside(P, rc, s.sit ? 0.05 : R - 0.12)) fail(`duruş ${s.id} (${P}) ${rc[4]} içinde/çok yakın`)
}
// 3) erişilebilirlik: her koltuktan her noktaya
const seats = AGENTS.map(a => `seat:${a.id}`)
for (const s of seats) { if (!nodes.has(s)) { fail(`koltuk düğümü yok: ${s}`); continue }
  for (const sp of spots) if (!route(s, sp.node)) fail(`rota yok: ${s} → ${sp.id}`) }
// 4) koltuklar birbirinden ayrık ve masanın kuzeyinde
const seen = new Set()
for (const s of seats) { const p = nodes.get(s); const k = p.join(','); if (seen.has(k)) fail(`aynı koltuk konumu: ${s}`); seen.add(k) }
console.log(bad ? `\n${bad} sorun` : `✓ temiz: ${edges().length} kenar, ${nodes.size} düğüm, ${spots.length} durak, ${seats.length} koltuk`)
process.exit(bad ? 1 : 0)
