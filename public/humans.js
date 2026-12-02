// İnsansı low-poly karakterler. makeRobot ile AYNI arayüzü döndürür (rig, body, head, eyes, ball, arms, elbows, hips, knees,
// props, cigTip, ring, label…) ve aynı eklem konumlarını kullanır; yaşam/poz kodu (life.js) değişmeden çalışır.
// Her rijit parça (kafa, gövde, kol/bacak segmentleri) tek mesh: köşe renkleriyle birleştirilmiş geometri → karakter başına ~14 çizim.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeNameLabel, iconTexture, makeCue, box, cyl, sphere, torus } from './models.js'

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, flatShading: true })
const EYE_MAT = new THREE.MeshBasicMaterial({ color: 0x1b1612 })
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 17)
const pick = (arr, h, salt) => arr[(h >>> (salt % 7)) % arr.length]

const SKIN = [0xf1c9a5, 0xe0ac82, 0xc58c63, 0x9a6a47, 0x7a4e32, 0xf6d7bb]
const HAIR = [0x1d1a17, 0x3a2a1c, 0x6b4a2a, 0xa5783a, 0xc9a24a, 0x8d2f1f, 0x4a4a52]
const PANTS = [0x2c3144, 0x3a3f4d, 0x4b4036, 0x27303a, 0x55505a]
const SHOES = [0x1b1b1f, 0x3a2a20, 0xe8e8ec, 0x2a3a5a]
const HAIRSTYLE = ['short', 'long', 'bun', 'curly', 'buzz', 'bald', 'short', 'long']

const V = new THREE.Vector3(), Qn = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), Mx = new THREE.Matrix4()
// geometri + renk + dönüşüm → köşe renkli, non-indexed geometri
function P(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  Mx.compose(V.set(x, y, z), Qn.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz))
  g.applyMatrix4(Mx)
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return g
}
const part = (geos, cast = true) => { const m = new THREE.Mesh(mergeGeometries(geos), MAT); m.castShadow = cast; return m }
// +z yönünde uzanan kapsül (kol/bacak parçası): z0'dan z0+L'e
const limb = (r, L, color, z0 = 0, o = {}) => P(new THREE.CapsuleGeometry(r, Math.max(0.01, L - 2 * r), 2, 6), color, { rx: Math.PI / 2, z: z0 + L / 2, ...o })
const ball = (r, color, o = {}) => P(new THREE.IcosahedronGeometry(r, 1), color, o)
const rbox = (w, h, d, color, o = {}) => P(new RoundedBoxGeometry(w, h, d, 1, Math.min(0.04, w / 3, h / 3, d / 3)), color, o)

export function makeHuman(agent) {
  const h = hash(agent.id)
  const skin = pick(SKIN, h, 1), hair = pick(HAIR, h, 2), pants0 = pick(PANTS, h, 3), shoe = pick(SHOES, h, 4)
  const style = HAIRSTYLE[(h >>> 5) % HAIRSTYLE.length]
  const beard = (h >>> 9) % 5 === 0 && style !== 'long' && style !== 'bun'
  const longSleeve = (h >>> 11) % 3 !== 0
  const room = agent.room
  const shirt = room === 'exec' ? 0x232a45 : agent.color
  const pants = room === 'exec' ? 0x232a45 : pants0
  const dark = 0x242836

  const g = new THREE.Group()
  const rig = new THREE.Group(); g.add(rig)
  const upper = new THREE.Group(); rig.add(upper)

  // ---- bacaklar: kalça eklemi + diz eklemi (life.js açıları aynı) ----
  rig.add(part([rbox(0.46, 0.2, 0.3, pants, { y: 0.62 })]))
  const hips = [], knees = []
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.12, 0.62, 0)
    hip.add(part([limb(0.09, 0.56, pants, 0), ball(0.1, pants, { z: 0.56 })]))
    const knee = new THREE.Group(); knee.position.set(0, 0, 0.56)
    knee.add(part([
      P(new THREE.CapsuleGeometry(0.075, 0.38, 2, 6), pants, { y: -0.3, z: 0.02 }),
      rbox(0.14, 0.09, 0.3, shoe, { y: -0.56, z: 0.09 }), // ayakkabı
      rbox(0.12, 0.02, 0.1, 0xffffff, { y: -0.52, z: 0.16 }),
    ], false)) // baldır+ayakkabı gölge düşürmez (çizim çağrısı tasarrufu)
    hip.add(knee); rig.add(hip)
    hips.push(hip); knees.push(knee)
  }

  // ---- gövde ----
  const torsoGeos = [
    rbox(0.5, 0.7, 0.3, shirt, { y: 1.02 }),
    P(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 6), skin, { y: 1.42 }), // boyun
    rbox(0.52, 0.06, 0.32, pants, { y: 0.69 }), // kemer
    ball(0.085, shirt, { x: -0.3, y: 1.3 }), ball(0.085, shirt, { x: 0.3, y: 1.3 }), // omuzlar
  ]
  if (room === 'exec') { // takım elbise: beyaz gömlek V + kravat + yaka kartı
    torsoGeos.push(P(new THREE.BoxGeometry(0.14, 0.34, 0.01), 0xf2f2f4, { y: 1.18, z: 0.155 }))
    torsoGeos.push(P(new THREE.BoxGeometry(0.05, 0.3, 0.012), 0xc0392b, { y: 1.12, z: 0.162 }))
    torsoGeos.push(P(new THREE.BoxGeometry(0.06, 0.05, 0.012), 0xc0392b, { y: 1.3, z: 0.162 }))
    torsoGeos.push(P(new THREE.BoxGeometry(0.1, 0.07, 0.012), 0xffd166, { x: 0.15, y: 1.08, z: 0.158 }))
  } else if (room === 'review') { // rozet
    torsoGeos.push(P(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 5), 0xffd166, { x: 0.12, y: 1.18, z: 0.158, rx: Math.PI / 2 }))
  } else if (room === 'dev') { // kapüşonlu üst (ceket çizgisi)
    torsoGeos.push(P(new THREE.TorusGeometry(0.1, 0.03, 4, 8, Math.PI), new THREE.Color(shirt).multiplyScalar(0.8).getHex(), { y: 1.36, z: -0.02, rx: Math.PI / 2 * 0.2 }))
    torsoGeos.push(P(new THREE.BoxGeometry(0.3, 0.12, 0.012), new THREE.Color(shirt).multiplyScalar(0.85).getHex(), { y: 0.82, z: 0.158 })) // cep
  }
  upper.add(part(torsoGeos))
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), new THREE.MeshBasicMaterial({ map: iconTexture(agent.icon), transparent: true }))
  badge.position.set(-0.13, 1.2, 0.162); upper.add(badge) // rol ikonlu isim kartı

  // ---- kafa ----
  const head = new THREE.Group(); head.position.y = 1.46
  const hg = [
    P(new THREE.IcosahedronGeometry(0.2, 2), skin, { y: 0.2, sy: 1.1, sz: 0.96 }),
    ball(0.045, skin, { x: -0.2, y: 0.2 }), ball(0.045, skin, { x: 0.2, y: 0.2 }), // kulaklar
    P(new THREE.ConeGeometry(0.035, 0.07, 4), new THREE.Color(skin).multiplyScalar(0.9).getHex(), { y: 0.17, z: 0.2, rx: Math.PI / 2 }), // burun
    P(new THREE.BoxGeometry(0.07, 0.016, 0.02), 0x7a3b32, { y: 0.1, z: 0.19 }), // ağız
    P(new THREE.BoxGeometry(0.07, 0.014, 0.02), hair, { x: -0.075, y: 0.285, z: 0.185, rz: 0.08 }), // kaşlar
    P(new THREE.BoxGeometry(0.07, 0.014, 0.02), hair, { x: 0.075, y: 0.285, z: 0.185, rz: -0.08 }),
  ]
  const cap = (r, o = {}) => P(new THREE.SphereGeometry(r, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, { y: 0.215, ...o })
  if (style === 'short') hg.push(cap(0.215, { z: -0.01 }))
  else if (style === 'buzz') hg.push(cap(0.205))
  else if (style === 'long') { hg.push(cap(0.218, { z: -0.015 })); hg.push(rbox(0.4, 0.46, 0.1, hair, { y: 0.08, z: -0.17 })) }
  else if (style === 'bun') { hg.push(cap(0.215, { z: -0.01 })); hg.push(ball(0.09, hair, { y: 0.44, z: -0.1 })) }
  else if (style === 'curly') for (const [x, z] of [[-0.12, 0], [0.12, 0], [0, 0.09], [0, -0.11], [-0.07, -0.08], [0.07, -0.08], [0, 0]]) hg.push(ball(0.1, hair, { x, y: 0.37, z }))
  if (beard) hg.push(rbox(0.26, 0.1, 0.1, hair, { y: 0.06, z: 0.14 }))
  // rol aksesuarları
  if (room === 'research') { // yuvarlak gözlük
    for (const sx of [-1, 1]) hg.push(P(new THREE.TorusGeometry(0.052, 0.008, 4, 10), dark, { x: sx * 0.075, y: 0.245, z: 0.2 }))
    hg.push(P(new THREE.BoxGeometry(0.04, 0.008, 0.008), dark, { y: 0.25, z: 0.2 }))
  } else if (room === 'dev') { // kulaklık
    hg.push(P(new THREE.TorusGeometry(0.23, 0.016, 4, 14, Math.PI), 0x20232d, { y: 0.2, rz: 0 }))
    for (const sx of [-1, 1]) hg.push(P(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 8), 0x20232d, { x: sx * 0.225, y: 0.2, rz: Math.PI / 2 }))
  } else if (room === 'writing') { // bere
    hg.push(P(new THREE.SphereGeometry(0.2, 8, 4), 0xd9534f, { y: 0.34, sy: 0.4, x: 0.02, z: -0.015 }))
    hg.push(ball(0.03, 0xd9534f, { y: 0.4 }))
  } else if (room === 'review') { // kasket
    hg.push(P(new THREE.SphereGeometry(0.22, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x2c3140, { y: 0.27 }))
    hg.push(P(new THREE.BoxGeometry(0.28, 0.02, 0.14), 0x2c3140, { y: 0.285, z: 0.21 }))
  }
  head.add(part(hg))
  // gözler: ayrı mesh (göz kırpma = ölçek)
  const eyes = []
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 4), EYE_MAT)
    e.position.set(sx * 0.075, 0.245, 0.185); e.userData.keepColor = true; e.castShadow = false
    head.add(e); eyes.push(e)
  }
  // durum göstergesi (the "plumbob"): yeşil boşta / turuncu çalışıyor / mavi bitti
  const status = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshStandardMaterial({ color: 0x9dffd0, emissive: 0x9dffd0, emissiveIntensity: 1.1, roughness: 0.3 }))
  status.position.y = 0.72; status.scale.y = 1.5; status.castShadow = false
  head.add(status)
  upper.add(head)

  // ---- kollar: omuz + dirsek eklemi; elde sigara/fincan/yemek ----
  const arms = [], elbows = []
  const sleeveCol = longSleeve ? shirt : skin
  for (const sx of [-1, 1]) {
    const a = new THREE.Group()
    a.rotation.order = 'YXZ'
    a.position.set(sx * 0.31, 1.3, 0.04)
    a.add(part([limb(0.07, 0.42, shirt, 0), ball(0.075, shirt)]))
    const e = new THREE.Group(); e.position.set(0, 0, 0.42)
    e.add(part([limb(0.062, 0.36, sleeveCol, 0), ball(0.07, sleeveCol), ball(0.058, skin, { z: 0.43 }), P(new THREE.BoxGeometry(0.07, 0.03, 0.1), skin, { z: 0.46, y: 0.01 })], false)) // ön kol gölge düşürmez
    a.add(e)
    a.rotation.x = 0.55
    upper.add(a)
    arms.push(a); elbows.push(e)
  }
  const hand = elbows[1]
  const cig = new THREE.Group()
  cig.add(box(0.035, 0.035, 0.2, 0xffffff, { y: -0.02, z: 0.1, shadow: false }))
  cig.add(box(0.036, 0.036, 0.05, 0xe8a24a, { y: -0.02, z: 0.02, shadow: false }))
  const cigTip = new THREE.Object3D(); cigTip.position.set(0, 0, 0.2); cig.add(cigTip)
  cigTip.add(sphere(0.03, 0xff5a1f, { o: { emissive: 0xff4010, emissiveIntensity: 1.5 }, detail: 0 }))
  cig.position.set(0, 0, 0.5)
  const cue = makeCue()
  const cup = new THREE.Group()
  cup.add(cyl(0.065, 0.055, 0.13, 0xffffff, { y: -0.04, seg: 10, shadow: false }))
  cup.add(torus(0.04, 0.012, 0xffffff, { x: 0.075, y: 0.03, ry: Math.PI / 2 }))
  cup.add(cyl(0.05, 0.05, 0.01, 0x6b3e26, { y: 0.085, seg: 10, shadow: false }))
  cup.position.set(0, 0.05, 0.52)
  const food = new THREE.Group()
  food.add(box(0.2, 0.04, 0.14, 0xe8c27a, { y: -0.02, shadow: false }))
  food.add(box(0.19, 0.035, 0.13, 0x6fcf6f, { y: 0.02, shadow: false }))
  food.add(box(0.2, 0.04, 0.14, 0xe8c27a, { y: 0.055, shadow: false }))
  food.position.set(0, 0.04, 0.52)
  for (const p of [cig, cup, food, cue]) { p.visible = false; hand.add(p) }

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, side: THREE.DoubleSide }))
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.05, 0.3); ring.visible = false
  g.add(ring)
  const label = makeNameLabel(agent.name, agent.role, agent.color)
  label.position.y = 2.85
  g.add(label)

  g.userData = { agentId: agent.id, rig, body: upper, head, eyes, ball: status, arms, elbows, hips, knees, props: { cig, cup, food, cue }, cigTip, stand: 0, ring, label, status: 'idle', phase: Math.random() * 6.28, blinkAt: 1 + Math.random() * 4 }
  g.traverse(o => { if (o.isMesh) o.userData.agentId = agent.id })
  return g
}
