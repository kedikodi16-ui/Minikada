// Yürüme sistemini kat planına karşı denetler (ızgara A* — public/nav.js):
// duruş noktaları engelde mi, her koltuktan her noktaya (ve geri) rota var mı, rota duvar/mobilyadan geçiyor mu,
// her odaya erişilebiliyor mu. Kullanım: node scripts/check-nav.mjs   (hata varsa çıkış kodu 1)
import { nodes, route, SPOTS, navRects, isFree, freePoint } from '../public/nav.js'
import { PLAN_ROOMS as ROOMS, SEATS, PLAN, FLOOR } from '../public/layout.js'
import { AGENTS } from '../public/agents-data.js'

let bad = 0
const fail = msg => { bad++; console.log('✗', msg) }
const rects = navRects()
const PAD = 0.1

function hits(a, b, rc, pad) {
  const [x0, z0, x1, z1] = [rc[0] - pad, rc[1] - pad, rc[2] + pad, rc[3] + pad]
  let t0 = 0, t1 = 1
  const dx = b[0] - a[0], dz = b[1] - a[1]
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dz, a[1] - z0], [dz, z1 - a[1]]]) {
    if (p === 0) { if (q < 0) return false } else { const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r } else { if (r < t0) return false; if (r < t1) t1 = r } }
  }
  return t0 <= t1
}
const segBad = (A, B) => rects.find(rc => hits(A, B, rc, rc[4].startsWith('duvar') ? 0.05 : PAD))

const spots = [...SPOTS.lunch, ...SPOTS.coffee, ...SPOTS.smoke, ...SPOTS.game, ...SPOTS.wc.flatMap(w => [...w.toilets, ...w.sinks])]
// 1) duruş noktaları engelsiz (oturulan taburelerde ızgara tabureyi zaten engel saymaz)
for (const s of spots) { const P = nodes.get(s.node); if (!P) fail(`nokta ${s.id}: düğüm yok`); else if (!isFree(P[0], P[1])) fail(`duruş ${s.id} (${P}) engelin içinde/çok yakın`) }
// 2) koltuklar: tek, masanın kuzeyinde, serbest
const seats = AGENTS.map(a => `seat:${a.id}`)
const seen = new Set()
for (const a of AGENTS) {
  const s = `seat:${a.id}`, p = nodes.get(s)
  if (!p) { fail(`koltuk düğümü yok: ${s}`); continue }
  if (!SEATS[a.room]?.[a.desk]) fail(`masa yok: ${a.id}`)
  if (seen.has(p.join(','))) fail(`aynı koltuk konumu: ${s}`); seen.add(p.join(','))
  if (!isFree(p[0], p[1])) fail(`koltuk ${s} (${p}) engelin içinde`)
}
// 3) erişilebilirlik ve rota geçerliliği: her koltuktan her noktaya, her noktadan koltuğa
let routes = 0, segs = 0
for (const s of seats) {
  if (!nodes.has(s)) continue
  for (const sp of spots) {
    for (const [a, b] of [[s, sp.node], [sp.node, s]]) {
      const r = route(a, b); routes++
      if (!r) { fail(`rota yok: ${a} → ${b}`); continue }
      for (let i = 1; i < r.length; i++) {
        segs++
        const A = nodes.get(r[i - 1]), B = nodes.get(r[i])
        const rc = segBad(A, B)
        if (rc) fail(`rota ${a} → ${b}: ${r[i - 1]}→${r[i]} ${rc[4]} ile çakışıyor`)
      }
    }
  }
}
// 4) her oda erişilebilir mi (ilk koltuktan oda merkezine en yakın serbest noktaya). Planda kapısı çizilmemiş/kapalı odalar uyarı sayılır.
const from = seats[0]
let closed = []
for (const r of ROOMS) {
  if (r.w < 2 || r.d < 2) continue
  const P = freePoint(r.x + r.w / 2, r.z + r.d / 2)
  if (!P || Math.hypot(P[0] - (r.x + r.w / 2), P[1] - (r.z + r.d / 2)) > Math.max(r.w, r.d)) { closed.push(r.name); continue }
  nodes.set(`room:${r.id}`, P)
  if (!route(from, `room:${r.id}`)) closed.push(r.name)
}
if (closed.length) console.log('! erişilemeyen/kapalı odalar (planda kapı yok ya da şaft):', closed.join(', '))
// 5) kapılar: her kapı açıklığında geçiş mümkün mü
for (const d of PLAN.doors) {
  const x = d.x, z = Math.min(d.z, FLOOR.d - 0.3)
  if (!isFree(x, z)) console.log(`! kapı (${x},${z}) ortası engelli (yalnızca uyarı: dar kapı/mobilya)`)
}
console.log(bad ? `\n${bad} sorun` : `✓ temiz: ${routes} rota, ${segs} parça, ${spots.length} durak, ${seats.length} koltuk, ${ROOMS.length} oda`)
process.exit(bad ? 1 : 0)
