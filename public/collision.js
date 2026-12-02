// Çarpışma: duvarlar (kapı boşlukları hariç), mobilya ayak izleri, masalar, korkuluklar — layout.js verisinden.
// Ofiste gezme (walk.js) ve geometri denetimi (scripts/check-nav.mjs) aynı engelleri kullanır.
import { WALLS, FURN, FOOT, DESKS, RAILS } from './layout.js'

const THICK = { outer: 0.3, low: 0.25, glass: 0.16 }
// [minx, minz, maxx, maxz, ad]
export function obstacleRects({ stools = true } = {}) {
  const rects = []
  for (const w of WALLS) {
    const horiz = w.z1 === w.z2, t = (THICK[w.type] ?? 0.2) / 2
    const a = horiz ? w.x1 : w.z1, b = horiz ? w.x2 : w.z2
    const doors = (w.doors ?? []).map(d => [d.at - d.w / 2, d.at + d.w / 2]).sort((p, q) => p[0] - q[0])
    let from = a
    const segs = []
    for (const [s, e] of doors) { segs.push([from, s]); from = e }
    segs.push([from, b])
    for (const [s, e] of segs) {
      if (e - s < 0.01) continue
      rects.push(horiz ? [s - t, w.z1 - t, e + t, w.z1 + t, `duvar(${w.x1},${w.z1})-(${w.x2},${w.z2})`] : [w.x1 - t, s - t, w.x1 + t, e + t, `duvar(${w.x1},${w.z1})-(${w.x2},${w.z2})`])
    }
  }
  for (const [x1, z1, x2, z2] of RAILS) rects.push([Math.min(x1, x2) - 0.06, Math.min(z1, z2) - 0.06, Math.max(x1, x2) + 0.06, Math.max(z1, z2) + 0.06, `korkuluk(${x1},${z1})-(${x2},${z2})`])
  const add = (x, z, w, d, ry, name) => {
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry))
    const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2
    if (hw > 0 && hd > 0) rects.push([x - hw, z - hd, x + hw, z + hd, name])
  }
  for (const f of FURN) {
    if (f.t === 'rug' || (f.t === 'stool' && !stools)) continue
    const [w0, d0] = FOOT[f.t] ?? [0, 0]
    add(f.x, f.z, f.w ?? w0, f.d ?? d0, f.ry ?? 0, `${f.t}(${f.x},${f.z})`)
  }
  for (const [room, list] of Object.entries(DESKS)) list.forEach(([x, z], i) => add(x, z, 2.2, 1.0, 0, `masa ${room}#${i}`))
  return rects
}

// Daire (yarıçap r) ile dikdörtgenlerin çarpışması: ekseni ayrı ayrı çözerek kayar
export function moveCircle(pos, dx, dz, r, rects) {
  const hit = (x, z) => { for (const rc of rects) if (x > rc[0] - r && x < rc[2] + r && z > rc[1] - r && z < rc[3] + r) return true; return false }
  if (!hit(pos.x + dx, pos.z)) pos.x += dx
  if (!hit(pos.x, pos.z + dz)) pos.z += dz
  return pos
}
