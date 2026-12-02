// Dış ortam ve atmosfer: orman, yol, sokak lambaları, gün/gece döngüsü, post-işlem, kalite kademeleri, statik birleştirme.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

// ---------- kalite kademeleri ----------
export const QUALITY = {
  low: { shadow: 1024, pr: 1.25, trees: 200, bloom: false, lights: 3, name: 'Düşük' },
  med: { shadow: 2048, pr: 1.5, trees: 420, bloom: false, lights: 5, name: 'Orta' },
  high: { shadow: 4096, pr: 2, trees: 760, bloom: true, lights: 9, name: 'Yüksek' },
}
export function pickQuality() {
  let q = null
  try { q = new URLSearchParams(location.search).get('q') || localStorage.getItem('ao-quality') } catch {}
  if (QUALITY[q]) return q
  const small = matchMedia?.('(pointer: coarse)').matches || /Android|Mobi|Termux/i.test(navigator.userAgent)
  return small ? 'low' : 'high'
}

const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const col = h => new THREE.Color(h)

// ---------- gün/gece anahtar kareleri (ofis saati) ----------
const KEYS = [
  { h: 8, sky: 0xf1c9a4, fog: 0xe9cdb4, sun: 0xffd2a0, sunI: 1.5, hemiS: 0xffe0c4, hemiG: 0x93a283, hemiI: 0.85, exp: 0.95, lamps: 0.4, bloom: 0.1, interior: 0.2 },
  { h: 9.5, sky: 0xb9dcff, fog: 0xc9e2f5, sun: 0xfff4e0, sunI: 2.1, hemiS: 0xffffff, hemiG: 0xb5c8aa, hemiI: 1.1, exp: 1.05, lamps: 0, bloom: 0.06, interior: 0 },
  { h: 16.5, sky: 0xb9dcff, fog: 0xc9e2f5, sun: 0xfff1d8, sunI: 2.0, hemiS: 0xffffff, hemiG: 0xb5c8aa, hemiI: 1.05, exp: 1.05, lamps: 0, bloom: 0.06, interior: 0 },
  { h: 18, sky: 0xff9d5c, fog: 0xd89066, sun: 0xff9a55, sunI: 1.6, hemiS: 0xffc79c, hemiG: 0x56654c, hemiI: 0.72, exp: 1.0, lamps: 0.65, bloom: 0.28, interior: 0.6 },
  { h: 19.3, sky: 0x333a78, fog: 0x2a3057, sun: 0x8fa0ff, sunI: 0.55, hemiS: 0x5762aa, hemiG: 0x1e2638, hemiI: 0.5, exp: 1.05, lamps: 1, bloom: 0.55, interior: 1 },
  { h: 21, sky: 0x0b1124, fog: 0x0d142e, sun: 0x8091dc, sunI: 0.4, hemiS: 0x33407c, hemiG: 0x10162a, hemiI: 0.4, exp: 1.15, lamps: 1, bloom: 0.62, interior: 1 },
]
const lerp = (a, b, t) => a + (b - a) * t
function sample(h) {
  h = Math.min(Math.max(h, KEYS[0].h), KEYS.at(-1).h)
  let i = 0
  while (i < KEYS.length - 2 && h > KEYS[i + 1].h) i++
  const a = KEYS[i], b = KEYS[i + 1]
  const t = (h - a.h) / (b.h - a.h)
  const c = (x, y) => col(x).lerp(col(y), t)
  return { sky: c(a.sky, b.sky), fog: c(a.fog, b.fog), sun: c(a.sun, b.sun), hemiS: c(a.hemiS, b.hemiS), hemiG: c(a.hemiG, b.hemiG),
    sunI: lerp(a.sunI, b.sunI, t), hemiI: lerp(a.hemiI, b.hemiI, t), exp: lerp(a.exp, b.exp, t), lamps: lerp(a.lamps, b.lamps, t), bloom: lerp(a.bloom, b.bloom, t), interior: lerp(a.interior, b.interior, t) }
}

// ---------- küçük doku üreticileri ----------
function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  draw(cv.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(cv)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}
const grassTex = repeat => canvasTex(256, 256, (c, w, h) => {
  const R = rng(7)
  c.fillStyle = '#4d7345'; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 2600; i++) { const g = 105 + R() * 50; c.fillStyle = `rgba(${55 + R() * 35},${g},${45 + R() * 28},0.5)`; c.fillRect(R() * w, R() * h, 2 + R() * 3, 2 + R() * 3) }
}, { repeat })
const asphaltTex = (repeat) => canvasTex(256, 128, (c, w, h) => {
  const R = rng(3)
  c.fillStyle = '#35383f'; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 1500; i++) { const v = 40 + R() * 40; c.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; c.fillRect(R() * w, R() * h, 2, 2) }
  c.fillStyle = '#e8e4c8'; c.fillRect(0, h / 2 - 3, w * 0.55, 6)
}, { repeat })
const glowTex = () => canvasTex(128, 128, (c, w, h) => {
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 62)
  g.addColorStop(0, 'rgba(255,214,140,0.9)'); g.addColorStop(0.4, 'rgba(255,190,100,0.35)'); g.addColorStop(1, 'rgba(255,180,90,0)')
  c.fillStyle = g; c.fillRect(0, 0, w, h)
})
const signTex = text => canvasTex(512, 128, (c, w, h) => {
  c.fillStyle = '#1f2433'; c.fillRect(0, 0, w, h)
  c.fillStyle = '#f4efe6'; c.font = '800 62px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(text, w / 2, h / 2 + 4)
  c.strokeStyle = '#d9a441'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16)
})

export function createEnv({ scene, renderer, camera, FLOOR, TERRACE, ENTRANCE, quality = pickQuality() }) {
  const Q = QUALITY[quality]
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pr))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping

  // ---------- ışıklar ----------
  const hemi = new THREE.HemisphereLight(0xffffff, 0xbfd0e8, 1.1)
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(Q.shadow, Q.shadow)
  Object.assign(sun.shadow.camera, { left: -56, right: 56, top: 52, bottom: -52, near: 1, far: 200 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.03
  scene.add(hemi, sun, sun.target)
  scene.fog = new THREE.Fog(0xc9e2f5, 90, 260)
  scene.background = col(0xb9dcff)

  const center = new THREE.Vector3(FLOOR.w / 2 + 2, 0, FLOOR.d / 2)
  sun.target.position.copy(center)

  // iç mekân sıcak ışıkları (gölgesiz; akşam açılır): konumlar kat planına göre ayarlanır
  const interior = []
  function setInteriorLights(points) {
    interior.forEach(l => scene.remove(l))
    interior.length = 0
    points.slice(0, Q.lights).forEach(([x, z, y = 3.6]) => {
      const l = new THREE.PointLight(0xffc88e, 0, 24, 1.6)
      l.position.set(x, y, z)
      scene.add(l); interior.push(l)
    })
  }

  // ---------- zemin, yol, kaldırım ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ map: grassTex([90, 90]), roughness: 1 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.63
  ground.receiveShadow = true
  scene.add(ground)

  const south = FLOOR.d
  const road = new THREE.Mesh(new THREE.PlaneGeometry(240, 7), new THREE.MeshStandardMaterial({ map: asphaltTex([30, 1]), roughness: 0.95 }))
  road.rotation.x = -Math.PI / 2; road.position.set(FLOOR.w / 2, -0.615, south + 9.5); road.receiveShadow = true
  scene.add(road)
  const walk = new THREE.Mesh(new THREE.BoxGeometry(240, 0.12, 3.2), new THREE.MeshStandardMaterial({ color: 0xb4b2aa, roughness: 0.9 }))
  walk.position.set(FLOOR.w / 2, -0.57, south + 4.2); walk.receiveShadow = true
  scene.add(walk)
  const curb = new THREE.Mesh(new THREE.BoxGeometry(240, 0.16, 0.25), new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.9 }))
  curb.position.set(FLOOR.w / 2, -0.55, south + 5.95)
  scene.add(curb)

  // ---------- çam ormanı (InstancedMesh) ----------
  {
    const cones = [[1.7, 2.2, 1.2], [1.35, 2.0, 2.4], [0.95, 1.8, 3.5]].map(([r, h, y]) => { const g = new THREE.ConeGeometry(r, h, 6); g.translate(0, y + h / 2 - 0.2, 0); return g.toNonIndexed() })
    const foliageGeo = mergeGeometries(cones)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.6, 5).toNonIndexed(); trunkGeo.translate(0, 0.8, 0)
    const N = Q.trees
    const foliage = new THREE.InstancedMesh(foliageGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), N)
    const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5b3f2c, roughness: 1, flatShading: true }), N)
    const R = rng(11), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
    let n = 0
    const keepOut = (x, z) => x > -14 && x < FLOOR.w + 9 && z > -8 && z < south + 12.5 // bina + teras + yol
    for (let tries = 0; n < N && tries < N * 12; tries++) {
      const x = -90 + R() * (FLOOR.w + 180), z = -80 + R() * (FLOOR.d + 150)
      if (keepOut(x, z)) continue
      const near = Math.hypot(x - center.x, z - center.z)
      if (R() < 0.35 * Math.max(0, 1 - near / 70)) continue // binanın yakınında biraz seyrek
      const k = 0.8 + R() * 1.25
      p.set(x, -0.63, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); s.set(k, k * (0.9 + R() * 0.5), k)
      m.compose(p, q, s)
      foliage.setMatrixAt(n, m); trunk.setMatrixAt(n, m)
      c.setHSL(0.33 + R() * 0.05, 0.4 + R() * 0.15, 0.2 + R() * 0.1); foliage.setColorAt(n, c)
      n++
    }
    foliage.count = trunk.count = n
    foliage.castShadow = false
    scene.add(foliage, trunk)
  }

  // ---------- sokak lambaları, bank, çalılar ----------
  const glowMats = [] // { m, base } emissive malzemeler (gece parlar)
  const lampGlows = [] // zemin ışık lekeleri
  const gtex = glowTex()
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4150, roughness: 0.6, metalness: 0.4 })
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1c8, emissive: 0xffd58a, emissiveIntensity: 0.1, roughness: 0.4 })
  glowMats.push({ m: bulbMat, base: 3.2, min: 0.08 })
  function streetLamp(x, z, rot = 0) {
    const g = new THREE.Group()
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.6, 8), poleMat); pole.position.y = 2.3
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), poleMat); arm.position.set(0.5, 4.55, 0)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.3), poleMat); head.position.set(1.0, 4.52, 0)
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.22), bulbMat); bulb.position.set(1.0, 4.44, 0)
    g.add(pole, arm, head, bulb)
    g.position.set(x, -0.63, z); g.rotation.y = rot
    scene.add(g)
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: gtex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
    spot.rotation.x = -Math.PI / 2
    spot.position.set(x + Math.cos(rot) * -1.0 * 1, -0.5, z + Math.sin(rot) * 1.0)
    scene.add(spot); lampGlows.push(spot)
    return g
  }
  for (let x = -14; x <= FLOOR.w + 14; x += 12) streetLamp(x, south + 5.5, Math.PI) // yola bakan kollu
  for (const x of [14, 46]) { // bank
    const b = new THREE.Group()
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.5), new THREE.MeshStandardMaterial({ color: 0x9a6b43, roughness: 0.9 })); seat.position.y = 0.5
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.07), seat.material); back.position.set(0, 0.8, 0.22)
    const legMat = poleMat
    for (const sx of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.45), legMat); l.position.set(sx, 0.25, 0); b.add(l) }
    b.add(seat, back); b.position.set(x, -0.5, south + 3.2); scene.add(b)
  }
  { // çalılar
    const R = rng(5), bushMat = new THREE.MeshStandardMaterial({ color: 0x3f7a45, roughness: 1, flatShading: true })
    for (let i = 0; i < 26; i++) {
      const x = -8 + R() * (FLOOR.w + 18), z = south + 1.4 + R() * 0.7
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + R() * 0.35, 1), bushMat); b.position.set(x, -0.35, z); b.scale.y = 0.75; b.castShadow = true
      scene.add(b)
    }
  }
  { // giriş saçağı + tabela (resepsiyonun güney cephesi)
    const x0 = ENTRANCE?.x ?? 7 // giriş: resepsiyon güney kapısı
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 3.0), new THREE.MeshStandardMaterial({ color: 0x424a5c, roughness: 0.6 })); roof.position.set(x0, 2.7, south + 1.6); roof.castShadow = true
    scene.add(roof)
    for (const dx of [-2.9, 2.9]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8), poleMat); post.position.set(x0 + dx, 1.35, south + 2.9); scene.add(post) }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshBasicMaterial({ map: signTex('AGENT OFFICE'), toneMapped: false }))
    sign.position.set(x0, 2.1, south + 0.12); scene.add(sign)
    const mat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 1.4), new THREE.MeshStandardMaterial({ color: 0x2c313f, roughness: 1 })); mat.position.set(x0, -0.52, south + 1.5)
    scene.add(mat)
  }

  { // park halindeki arabalar (yol kenarında)
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 })
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1c2a3a, roughness: 0.2, metalness: 0.4 })
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 0.1, roughness: 0.3 })
    glowMats.push({ m: lightMat, base: 2.4, min: 0.05 })
    const car = (x, z, color, ry = 0) => {
      const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.3, flatShading: true })
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 1.8), body); b.position.y = 0.55
      const c = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.62, 1.6), glassMat); c.position.set(-0.2, 1.17, 0)
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 1.5), body); roof.position.set(-0.2, 1.52, 0)
      g.add(b, c, roof)
      for (const sx of [-1.35, 1.35]) for (const sz of [-0.9, 0.9]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 10), wheelMat); w.rotation.x = Math.PI / 2; w.position.set(sx, 0.34, sz); g.add(w) }
      for (const sz of [-0.6, 0.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.3), lightMat); l.position.set(2.1, 0.62, sz); g.add(l) }
      g.position.set(x, -0.63, z); g.rotation.y = ry
      g.traverse(o => { if (o.isMesh) o.castShadow = true })
      scene.add(g)
    }
    car(14, south + 8.4, 0x2f6fd6); car(30, south + 8.4, 0xd24a3a, Math.PI); car(47, south + 8.4, 0xe9e9ee); car(60, south + 11.2, 0x2a2d35, Math.PI)
  }

  // ---------- parlayan malzemeleri kaydet (lamba/ekran) ----------
  function registerGlow(root) {
    const seen = new Set(glowMats.map(g => g.m))
    root.traverse(o => {
      if (!o.isMesh || o.userData.noGlow) return
      const m = o.material
      if (!m || seen.has(m) || m.userData?.noGlow) return
      if (m.isMeshStandardMaterial && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) { seen.add(m); glowMats.push({ m, base: m.emissiveIntensity * 2.2, min: 0.4 }) }
      else if (m.isMeshBasicMaterial && m.map && m.toneMapped === false) { seen.add(m); glowMats.push({ m, base: 1.7, min: 1, basic: true }) } // ekranlar: geceleri parlar
    })
  }

  // ---------- statik birleştirme: çizim çağrılarını azaltır ----------
  // Düz renkli (dokusuz, parlamasız, saydam olmayan) malzemeler köşe rengine çevrilip ortak malzemede birleşir: çizim çağrısı ~250 → ~60
  const vcMats = new Map()
  const vcMat = m => {
    const key = `${m.roughness}|${m.metalness}|${m.flatShading}|${m.side}`
    if (!vcMats.has(key)) vcMats.set(key, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: m.roughness, metalness: m.metalness, flatShading: m.flatShading, side: m.side }))
    return vcMats.get(key)
  }
  const bakeable = m => m.isMeshStandardMaterial && !m.map && !m.transparent && !m.emissiveMap && !m.vertexColors && (m.emissiveIntensity === 0 || m.emissive.getHex() === 0)
  function mergeStatic(root, skip = () => false) {
    const groups = new Map()
    const list = []
    root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !skip(o) && o.parent) list.push(o) })
    const blocked = o => { for (let p = o; p; p = p.parent) if (p.userData?.noMerge) return true; return false }
    for (const o of list) {
      if (blocked(o) || !o.material || Array.isArray(o.material)) continue
      o.updateWorldMatrix(true, false)
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      g.applyMatrix4(o.matrixWorld)
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
      let material = o.material, mkey = o.material.uuid
      if (bakeable(o.material)) {
        const c = o.material.color, n = g.attributes.position.count, arr = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b }
        g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
        material = vcMat(o.material); mkey = 'vc:' + material.uuid
      } else if (!g.attributes.color) { /* dokulu/parlayan: renk özniteliği yok */ }
      const key = `${mkey}|${+o.castShadow}${+o.receiveShadow}`
      if (!groups.has(key)) groups.set(key, { material, cast: o.castShadow, recv: o.receiveShadow, geos: [] })
      groups.get(key).geos.push(g)
      o.parent.remove(o)
    }
    let merged = 0
    for (const { material, cast, recv, geos } of groups.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos)
      if (!geo) continue
      const mesh = new THREE.Mesh(geo, material)
      mesh.castShadow = cast; mesh.receiveShadow = recv
      mesh.frustumCulled = false
      scene.add(mesh); merged++
    }
    return { before: list.length, after: merged }
  }

  // Hareket eden ama rijit nesneleri (sandalye) tek mesh'e çevir: grubun yerel uzayında, köşe renkli
  function bakeGroup(group) {
    group.updateWorldMatrix(true, true)
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert()
    const meshes = []
    group.traverse(o => { if (o.isMesh) meshes.push(o) })
    const byMat = new Map()
    for (const o of meshes) {
      if (!bakeable(o.material)) continue
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
      const c = o.material.color, n = g.attributes.position.count, arr = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
      const m = vcMat(o.material)
      if (!byMat.has(m)) byMat.set(m, [])
      byMat.get(m).push(g)
      o.parent.remove(o)
    }
    for (const [m, geos] of byMat) { const mesh = new THREE.Mesh(geos.length === 1 ? geos[0] : mergeGeometries(geos), m); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh) }
  }

  // ---------- post-işlem ----------
  let composer = null, bloom = null
  if (Q.bloom) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: 4 }))
    composer.addPass(new RenderPass(scene, camera))
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 1.05) // eşik >1: yalnızca HDR parlayanlar (lamba/ekran) parlar, etiketler değil
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
  }
  function resize(w, h) { if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h) } }
  function render() { composer ? composer.render() : renderer.render(scene, camera) }

  // ---------- gün/gece ----------
  let mode = 'auto'
  try { mode = localStorage.getItem('ao-light') || 'auto' } catch {}
  const MODE_HOUR = { day: 12, night: 21 }
  let lastH = -1
  const sunPos = new THREE.Vector3()
  function apply(h) {
    const k = sample(h)
    scene.background.copy(k.sky)
    scene.fog.color.copy(k.fog)
    hemi.color.copy(k.hemiS); hemi.groundColor.copy(k.hemiG); hemi.intensity = k.hemiI
    sun.color.copy(k.sun); sun.intensity = k.sunI
    // güneş doğudan batıya; geceleri yüksekte "ay"
    const night = h >= 19.3
    const a = night ? 0.15 : (h - 8) / 11
    const el = night ? 0.8 : Math.sin(Math.max(0.12, Math.min(0.95, a)) * Math.PI) * 0.9 + 0.1
    sunPos.set(center.x + Math.cos(a * Math.PI) * -45, 14 + el * 38, center.z + 22)
    sun.position.copy(sunPos)
    renderer.toneMappingExposure = k.exp
    for (const l of interior) l.intensity = k.interior * 40
    for (const s of lampGlows) s.material.opacity = k.lamps * 0.55
    for (const { m, base, min, basic } of glowMats) {
      const f = min + (1 - min) * k.lamps
      if (basic) m.color.setScalar(1 + (base - 1) * k.lamps)
      else m.emissiveIntensity = base * f
    }
    if (bloom) bloom.strength = k.bloom
    lastH = h
  }
  function update(clockH) {
    const h = mode === 'auto' ? clockH : MODE_HOUR[mode]
    if (Math.abs(h - lastH) > 0.01) apply(h)
  }
  function setMode(m) {
    mode = m; lastH = -1
    try { localStorage.setItem('ao-light', m) } catch {}
  }

  return { hemi, sun, quality, Q, setInteriorLights, registerGlow, mergeStatic, bakeGroup, update, setMode, getMode: () => mode, render, resize, get composer() { return composer } }
}
