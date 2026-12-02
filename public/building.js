// Bina: kat planı Blender'da modellendi (public/plan/t1..t8.glb, scripts/plan-src); burada yüklenir, kamera tarafındaki duvarlar kesit
// görünüm için alçaltılır, cam bölmeler saydamlaşır. Koltuk sandalyeleri, bölüm halıları ve oda etiketleri koddan eklenir.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ROOMS, ZONES, SEATS, PLAN_ROOMS, FLOOR, PLAN } from './layout.js'
import { AGENTS } from './agents.js'
import * as M from './models.js'
import { obstacleRects } from './collision.js'

const GLASS = new THREE.MeshStandardMaterial({ color: 0xbfd9e8, transparent: true, opacity: 0.22, roughness: 0.08, metalness: 0.2, depthWrite: false })
const CUT = 1.15 / 2.7 // kesit duvar yüksekliği oranı

export async function buildBuilding({ scene }) {
  const add = o => { scene.add(o); return o }
  const put = (obj, x, z, ry = 0, y = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; return add(obj) }

  // ---------- Blender modeli (plan 180° döndürülür: giriş güneyde) ----------
  const root = new THREE.Group()
  root.rotation.y = Math.PI
  root.position.set(PLAN.W, 0, PLAN.ZMAX)
  add(root)
  const loader = new GLTFLoader()
  const gltfs = await Promise.all(PLAN.glb.map(u => loader.loadAsync(u)))
  for (const g of gltfs) root.add(g.scene)
  root.updateMatrixWorld(true)
  const box = new THREE.Box3(), sz = new THREE.Vector3(), c = new THREE.Vector3()
  const hex = o => o.material.color.getHexString()
  const doomed = []
  root.traverse(o => {
    if (!o.isMesh) return
    o.castShadow = true; o.receiveShadow = true
    o.material.roughness = 0.9; o.material.metalness = 0
    if (!o.name.startsWith('wall')) return
    box.setFromObject(o); box.getSize(sz); box.getCenter(c)
    if (box.min.x > FLOOR.w + 0.5 || box.max.x < -0.5 || box.max.z < -1.5) { doomed.push(o); return } // bina dışındaki uzantı
    if (hex(o) === 'bcd9e8') { o.material = GLASS; o.userData.noMerge = true; o.renderOrder = 2; return } // cam bölme
    const north = c.z < 2.5, west = c.x > FLOOR.w - 2.5 // 180° sonrası: planın doğusu batıda
    const low = Math.min(sz.x, sz.z) < 0.28 || !(north || west) // ince bölmeler ve güney/doğu cephe: kesit
    if (low || !(north || west)) o.scale.y = CUT
  })
  doomed.forEach(o => o.parent.remove(o))

  // ---------- zemin: planda zemini çizilmemiş iç alanlar (dıştan taşan alan hariç) ----------
  {
    const C = 0.5, X0 = -2, Z0 = -2, nx = Math.ceil((FLOOR.w + 4) / C), nz = Math.ceil((FLOOR.d + 6) / C)
    const wall = new Uint8Array(nx * nz)
    const mark = ([x0, z0, x1, z1]) => { for (let j = Math.max(0, Math.floor((z0 - Z0) / C)); j <= Math.min(nz - 1, Math.floor((z1 - Z0) / C)); j++) for (let i = Math.max(0, Math.floor((x0 - X0) / C)); i <= Math.min(nx - 1, Math.floor((x1 - X0) / C)); i++) wall[j * nx + i] = 1 }
    for (const r of obstacleRects()) if (r[4] === 'duvar') mark(r)
    for (const d of PLAN.doors) mark(d.axis === 'x' ? [d.x - d.w / 2, d.z - 0.3, d.x + d.w / 2, d.z + 0.3] : [d.x - 0.3, d.z - d.w / 2, d.x + 0.3, d.z + d.w / 2])
    const out = new Uint8Array(nx * nz), st = [0]
    out[0] = 1
    while (st.length) {
      const u = st.pop(), ui = u % nx, uj = (u / nx) | 0
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const vi = ui + di, vj = uj + dj
        if (vi < 0 || vj < 0 || vi >= nx || vj >= nz) continue
        const v = vj * nx + vi
        if (!out[v] && !wall[v]) { out[v] = 1; st.push(v) }
      }
    }
    // satır satır birleştir
    for (let j = 0; j < nz; j++) {
      let i = 0
      while (i < nx) {
        if (out[j * nx + i]) { i++; continue }
        let k = i; while (k < nx && !out[j * nx + k]) k++
        const x0 = X0 + i * C, x1 = X0 + k * C, z0 = Z0 + j * C
        if (x1 > -1 && x0 < FLOOR.w + 1 && z0 > -1.5 && z0 < FLOOR.d + 0.3) add(M.box(x1 - x0, 0.1, C, 0xd8d4cb, { x: (x0 + x1) / 2, z: z0 + C / 2, y: -0.13, shadow: false, r: 0.005 }))
        i = k
      }
    }
  }

  // ---------- koltuk sandalyeleri + bölüm halıları (sandalyeler kalkınca geri çekilir) ----------
  const chairs = new Map()
  const CH = { research: 0x5a8bd6, dev: 0x4cae82, writing: 0xe49a4a, review: 0x9b79d6, exec: 0xd9777a, spare: 0x8e97a8 }
  const accent = Object.fromEntries(ZONES.map(z => [z.id, z.accent]))
  for (const [zone, list] of Object.entries(SEATS)) {
    list.forEach((s, i) => {
      if (accent[zone]) add(M.box(1.15, 0.025, 1.15, accent[zone], { x: s.x, z: s.z, y: 0.0, shadow: false, r: 0.01 })) // bölüm rengi halı
      const chair = put(M.makeChair(CH[zone] ?? CH.spare), s.x, s.z, s.ry)
      chair.userData.base = { x: s.x, z: s.z, ry: s.ry }
      chair.userData.noMerge = true
      const agent = AGENTS.find(a => a.room === zone && a.desk === i)
      if (agent) chairs.set(agent.id, chair)
    })
  }

  // ---------- oda etiketleri (yere yazılı) ----------
  const roomById = Object.fromEntries(ROOMS.map(r => [r.id, r]))
  const seenName = new Set()
  for (const r of [...PLAN_ROOMS].sort((p, q) => q.w * q.d - p.w * p.d)) {
    if (seenName.has(r.name)) continue
    seenName.add(r.name)
    if (r.w < 3 || r.d < 2 || /^(Koridor|Etiketsiz|Merdiven)/.test(r.name)) continue
    const s = Math.min(1, (r.w - 0.8) / 5.2)
    const lab = M.makeRoomLabel(r.name)
    lab.scale.setScalar(s)
    lab.position.set(r.x + 0.4 + 2.56 * s, 0.06, r.z + r.d - 0.7)
    add(lab)
  }
  return { chairs, roomById }
}
