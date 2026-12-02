// Çarpışma: kat planından (plan-data.js: duvarlar, masalar, mobilya) — kapı boşlukları planda zaten açıktır.
// Ofiste gezme (walk.js), yürüme ızgarası (nav.js) ve geometri denetimi (scripts/check-nav.mjs) aynı engelleri kullanır.
import { PLAN } from './plan-data.js'

const key = c => c.join(',')
// oturulan sandalyeler (mola noktaları) engel sayılmaz (nav hedefi)
const SIT = new Set([...PLAN.spots.lunch, ...PLAN.spots.game].filter(s => s.chair).map(s => key(s.chair)))
// [minx, minz, maxx, maxz, ad]
export function obstacleRects({ stools = true } = {}) {
  return PLAN.rects.filter(r => stools || !(r[4] === 'sandalye' || r[4] === 'puf') || !SIT.has(key(r.slice(0, 4)))).map(r => [...r])
}

// Daire (yarıçap r) ile dikdörtgenlerin çarpışması: ekseni ayrı ayrı çözerek kayar
export function moveCircle(pos, dx, dz, r, rects) {
  const hit = (x, z) => { for (const rc of rects) if (x > rc[0] - r && x < rc[2] + r && z > rc[1] - r && z < rc[3] + r) return true; return false }
  if (!hit(pos.x + dx, pos.z)) pos.x += dx
  if (!hit(pos.x, pos.z + dz)) pos.z += dz
  return pos
}
