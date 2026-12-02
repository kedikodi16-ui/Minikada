import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// ======================= Temel yardımcılar =======================
const mats = new Map()
export const mat = (color, o = {}) => {
  const key = color + JSON.stringify(o)
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04, flatShading: true, ...o }))
  return mats.get(key)
}

export function box(w, h, d, color, { r = 0.04, x = 0, y = 0, z = 0, o, shadow = true } = {}) {
  const rr = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, rr), mat(color, o)) // segments=1: üçgen sayısını ~3 kat azaltır
  m.position.set(x, y + h / 2, z) // y = alt kenar
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}
export function cyl(rt, rb, h, color, { x = 0, y = 0, z = 0, seg = 10, o, shadow = true } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, o))
  m.position.set(x, y + h / 2, z)
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}
export function sphere(r, color, { x = 0, y = 0, z = 0, o, detail = 1 } = {}) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat(color, o))
  m.position.set(x, y, z)
  m.castShadow = true
  return m
}
export function torus(R, r, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, arc = Math.PI * 2, o } = {}) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, r, 6, 14, arc), mat(color, o))
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, 0)
  m.castShadow = true
  return m
}
export function plane(w, h, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material)
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, 0)
  return m
}
const G = (...kids) => { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g }

// deterministik rastgele
function rng(seed) {
  let a = seed >>> 0
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

// ======================= Dokular =======================
const texCache = new Map()
function ctex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key)
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  draw(cv.getContext('2d'), w, h, rng(hash(key)))
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  texCache.set(key, t)
  return t
}
const css = n => '#' + new THREE.Color(n).getHexString()
const shade = (n, k) => '#' + new THREE.Color(n).multiplyScalar(k).getHexString()

export function screenTexture(kind) {
  return ctex('screen:' + kind, 256, 160, (c, w, h, R) => {
    if (kind === 'code') {
      c.fillStyle = '#1b2030'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#2a3150'; c.fillRect(0, 0, w, 14)
      const pal = ['#7ee787', '#79c0ff', '#ffa657', '#d2a8ff', '#e6edf3']
      for (let y = 22, i = 0; y < h - 6; y += 12, i++) {
        const ind = Math.floor(R() * 3) * 16
        c.fillStyle = '#3a4260'; c.fillRect(6, y, 10, 6)
        let x = 22 + ind
        for (let k = 0; k < 1 + Math.floor(R() * 3); k++) { const ww = 16 + R() * 50; c.fillStyle = pal[Math.floor(R() * pal.length)]; c.fillRect(x, y, ww, 6); x += ww + 6 }
      }
    } else if (kind === 'doc') {
      c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#ffa94d'; c.fillRect(0, 0, w, 14)
      c.fillStyle = '#2d3550'; c.fillRect(20, 26, 110, 12)
      for (let y = 50; y < h - 8; y += 12) { c.fillStyle = '#b8bfd0'; c.fillRect(20, y, 150 + R() * 70, 5) }
      c.fillStyle = '#ffd9a8'; c.fillRect(150, 30, 90, 50)
    } else if (kind === 'chart') {
      c.fillStyle = '#f4f8ff'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#ff6b6b'; c.fillRect(0, 0, w, 14)
      const cols = ['#4a7cff', '#4cc38a', '#ffa94d', '#b48cf2']
      for (let i = 0; i < 7; i++) { const bh = 20 + R() * 80; c.fillStyle = cols[i % 4]; c.fillRect(18 + i * 32, h - 14 - bh, 22, bh) }
      c.strokeStyle = '#22283a'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, 110); for (let i = 1; i < 8; i++) c.lineTo(14 + i * 32, 60 + R() * 50); c.stroke()
    } else if (kind === 'review') {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#b48cf2'; c.fillRect(0, 0, w, 14)
      for (let y = 26, i = 0; y < h - 10; y += 24, i++) {
        c.strokeStyle = '#8b93a8'; c.lineWidth = 2; c.strokeRect(14, y, 14, 14)
        c.fillStyle = i === 2 ? '#ff6b6b' : '#4cc38a'; c.fillRect(17, y + 3, 8, 8)
        c.fillStyle = '#b8bfd0'; c.fillRect(40, y + 4, 120 + R() * 80, 6)
      }
    } else { // search
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#4a9eff'; c.fillRect(0, 0, w, 14)
      c.fillStyle = '#e8eef8'; c.fillRect(20, 24, 216, 18)
      c.fillStyle = '#4a9eff'; c.fillRect(212, 24, 24, 18)
      for (let y = 54; y < h - 8; y += 26) { c.fillStyle = '#2d5fd0'; c.fillRect(20, y, 90 + R() * 60, 6); c.fillStyle = '#b8bfd0'; c.fillRect(20, y + 10, 180 + R() * 50, 4) }
    }
  })
}
const SCREEN_BY_ROOM = { research: 'search', dev: 'code', writing: 'doc', review: 'review', exec: 'chart' }

const keyboardTex = () => ctex('keyboard', 256, 80, (c, w, h) => {
  c.fillStyle = '#e7eaf1'; c.fillRect(0, 0, w, h)
  for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) { c.fillStyle = r === 3 && k > 3 && k < 9 ? '#c9cfdd' : '#ffffff'; c.fillRect(6 + k * 17.4, 6 + r * 17.5, 14, 14) }
})

function boardTexture(kind) {
  return ctex('board:' + kind, 512, 256, (c, w, h, R) => {
    if (kind === 'kanban') {
      c.fillStyle = '#1f2a44'; c.fillRect(0, 0, w, h)
      const cols = ['YAPILACAK', 'DEVAM', 'BİTTİ']
      cols.forEach((t, i) => {
        c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(14 + i * 166, 14, 158, h - 28)
        c.fillStyle = '#cfe1ff'; c.font = '700 18px system-ui'; c.fillText(t, 24 + i * 166, 40)
        for (let k = 0; k < 2 + Math.floor(R() * 3); k++) { c.fillStyle = ['#ffd166', '#7ee787', '#79c0ff', '#ff9aa8'][Math.floor(R() * 4)]; c.fillRect(24 + i * 166, 56 + k * 48, 138, 38) }
      })
    } else if (kind === 'mind') {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h)
      c.strokeStyle = '#4a7cff'; c.lineWidth = 4
      const pts = [[256, 128], [110, 60], [110, 200], [400, 60], [400, 200], [256, 30]]
      for (let i = 1; i < pts.length; i++) { c.beginPath(); c.moveTo(...pts[0]); c.lineTo(...pts[i]); c.stroke() }
      pts.forEach(([x, y], i) => { c.fillStyle = i ? '#cfe3ff' : '#4a7cff'; c.beginPath(); c.arc(x, y, i ? 34 : 46, 0, 7); c.fill() })
    } else if (kind === 'scribble') {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h)
      c.strokeStyle = '#ff8a3d'; c.lineWidth = 6
      c.beginPath(); c.moveTo(30, 60); for (let x = 30; x < 480; x += 24) c.lineTo(x, 60 + Math.sin(x / 20) * 14); c.stroke()
      c.strokeStyle = '#4a7cff'; for (let y = 120; y < 230; y += 34) { c.beginPath(); c.moveTo(30, y); c.lineTo(160 + R() * 280, y); c.stroke() }
    } else if (kind === 'slides') {
      c.fillStyle = '#25405a'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#ffffff'; c.font = '700 40px system-ui'; c.fillText('Haftalık Plan', 36, 80)
      c.fillStyle = '#7ad3c6'; c.fillRect(36, 104, 200, 8)
      for (let i = 0; i < 4; i++) { c.fillStyle = '#9fe0d6'; c.fillRect(48, 140 + i * 26, 160 + R() * 220, 10) }
    } else if (kind === 'report') {
      c.fillStyle = '#3a2f66'; c.fillRect(0, 0, w, h)
      for (let i = 0; i < 6; i++) { c.fillStyle = '#c7a3ff'; c.fillRect(40 + i * 72, h - 40 - R() * 130, 46, 130); }
      c.fillStyle = '#ffffff'; c.font = '700 26px system-ui'; c.fillText('KALİTE', 40, 44)
    } else { // logo
      c.fillStyle = '#f08aa8'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#fff'; c.font = '800 54px system-ui'; c.textAlign = 'center'; c.fillText('AGENT OFİSİ', w / 2, h / 2 + 18)
    }
  })
}

export function floorMaterial(kind, color, w, d) {
  const key = `floor:${kind}:${color}`
  const base = ctex(key, 256, 256, (c, W, H, R) => {
    const col = new THREE.Color(color)
    if (kind === 'carpet') {
      c.fillStyle = css(color); c.fillRect(0, 0, W, H)
      for (let i = 0; i < 2600; i++) { c.fillStyle = shade(color, 0.93 + R() * 0.14); c.fillRect(R() * W, R() * H, 2, 2) }
      c.strokeStyle = shade(color, 0.88); c.lineWidth = 2; c.strokeRect(1, 1, W - 2, H - 2)
    } else if (kind === 'wood') {
      for (let p = 0; p < 4; p++) {
        c.fillStyle = shade(color, 0.9 + R() * 0.16); c.fillRect(0, p * 64, W, 64)
        for (let i = 0; i < 40; i++) { c.fillStyle = shade(color, 0.85 + R() * 0.1); c.fillRect(R() * W, p * 64 + 4 + R() * 56, 20 + R() * 40, 1.5) }
        c.fillStyle = shade(color, 0.72); c.fillRect(0, p * 64, W, 2)
        const jx = R() * W; c.fillRect(jx, p * 64, 2, 64)
      }
    } else if (kind === 'herring') { // parke (balıksırtı/basket örgü)
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        const horiz = (i + j) % 2 === 0
        for (let k = 0; k < 2; k++) {
          c.fillStyle = shade(color, 0.86 + R() * 0.24)
          const x = i * 32 + (horiz ? 0 : k * 16), y = j * 32 + (horiz ? k * 16 : 0), w = horiz ? 32 : 16, h = horiz ? 16 : 32
          c.fillRect(x, y, w, h)
          c.strokeStyle = shade(color, 0.6); c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
          for (let q = 0; q < 3; q++) { c.fillStyle = shade(color, 0.8); c.fillRect(x + R() * (w - 8), y + R() * (h - 2), 6, 1) }
        }
      }
    } else if (kind === 'servertile') { // yükseltilmiş zemin karoları
      c.fillStyle = css(color); c.fillRect(0, 0, W, H)
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        c.strokeStyle = shade(color, 0.6); c.lineWidth = 2; c.strokeRect(i * 64 + 1, j * 64 + 1, 62, 62)
        c.fillStyle = shade(color, 0.75)
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) c.fillRect(i * 64 + 14 + a * 16, j * 64 + 14 + b * 16, 4, 4)
      }
    } else { // tiles
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? shade(color, 0.93) : css(color); c.fillRect(i * 128, j * 128, 128, 128) }
      c.strokeStyle = shade(color, 0.8); c.lineWidth = 3
      c.strokeRect(0, 0, W, H); c.beginPath(); c.moveTo(128, 0); c.lineTo(128, H); c.moveTo(0, 128); c.lineTo(W, 128); c.stroke()
    }
  })
  const t = base.clone()
  t.needsUpdate = true
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(w / 2, d / 2)
  return new THREE.MeshStandardMaterial({ map: t, roughness: kind === 'tiles' || kind === 'servertile' ? 0.4 : 0.9, metalness: 0 })
}

// ======================= Ofis mobilyası =======================
export function makeDesk({ dual = false, room = 'research' } = {}) {
  const g = new THREE.Group()
  const wood = 0xf1dfc6, woodD = 0xcaa985
  g.add(box(2.2, 0.07, 1.0, wood, { y: 0.74, r: 0.03 }))
  g.add(box(2.24, 0.025, 1.04, woodD, { y: 0.725 }))
  // sol yan panel, sağ çekmece bloğu
  g.add(box(0.06, 0.72, 0.9, woodD, { x: -1.04, z: 0 }))
  g.add(box(0.62, 0.66, 0.86, woodD, { x: 0.76, y: 0.06 }))
  for (let i = 0; i < 3; i++) {
    g.add(box(0.54, 0.18, 0.03, wood, { x: 0.76, y: 0.1 + i * 0.2, z: -0.45, r: 0.02 })) // çekmece önü (-z robota bakar)
    g.add(box(0.2, 0.025, 0.03, 0x6e7690, { x: 0.76, y: 0.2 + i * 0.2, z: -0.475 }))
  }
  g.add(box(1.3, 0.04, 0.04, 0x8e96ab, { x: -0.3, y: 0.38, z: 0.4 })) // kablo kanalı
  // monitör(ler)
  const kind = SCREEN_BY_ROOM[room] || 'code'
  const xs = dual ? [-0.62, 0.0] : [-0.35]
  xs.forEach((sx, i) => {
    const mon = new THREE.Group()
    mon.add(cyl(0.2, 0.22, 0.03, 0x4a4f5c, { y: 0.81, seg: 12 }))
    mon.add(box(0.07, 0.24, 0.05, 0x4a4f5c, { y: 0.82 }))
    mon.add(box(0.76, 0.48, 0.05, 0x2c3140, { y: 1.03, r: 0.03 }))
    mon.add(plane(0.68, 0.4, new THREE.MeshBasicMaterial({ map: screenTexture(i ? 'doc' : kind), toneMapped: false }), { y: 1.27, z: 0.03 }))
    mon.position.set(sx, 0, 0.15)
    mon.rotation.y = Math.PI + (dual ? (i ? -0.12 : 0.12) : 0)
    g.add(mon)
  })
  // klavye + mouse
  g.add(box(0.66, 0.025, 0.22, 0xe7eaf1, { x: -0.3, y: 0.81, z: -0.22, r: 0.02 }))
  g.add(plane(0.62, 0.19, new THREE.MeshBasicMaterial({ map: keyboardTex(), toneMapped: false }), { x: -0.3, y: 0.8365, z: -0.22, rx: -Math.PI / 2 }))
  g.add(box(0.28, 0.01, 0.24, 0x5a6384, { x: 0.18, y: 0.81, z: -0.22 }))
  g.add(box(0.07, 0.035, 0.11, 0xffffff, { x: 0.18, y: 0.82, z: -0.22, r: 0.03 }))
  // aksesuarlar
  const mug = G(cyl(0.065, 0.06, 0.13, 0xff8a8a, { y: 0.81, seg: 10 }), torus(0.045, 0.012, 0xff8a8a, { x: 0.075, y: 0.88, ry: 0 }))
  mug.position.set(0.55, 0, -0.1)
  g.add(mug)
  const cup = cyl(0.07, 0.065, 0.14, 0x6aa8ff, { x: -0.95, y: 0.81, z: 0.3 })
  g.add(cup)
  for (let i = 0; i < 3; i++) {
    const p = cyl(0.01, 0.01, 0.22, [0xffd23f, 0xff6b6b, 0x4cc38a][i], { x: -0.95 + (i - 1) * 0.025, y: 0.9, z: 0.3, seg: 5 })
    p.rotation.z = (i - 1) * 0.25
    g.add(p)
  }
  const papers = G(box(0.3, 0.025, 0.4, 0xffffff, { y: 0.81, r: 0.005 }), box(0.3, 0.025, 0.4, 0xf2f6ff, { y: 0.835, r: 0.005 }))
  papers.position.set(0.8, 0, 0.18); papers.rotation.y = 0.2
  g.add(papers)
  g.add(box(0.1, 0.005, 0.1, 0xffe066, { x: -0.7, y: 1.2, z: 0.2, o: { emissive: 0xffe066, emissiveIntensity: 0.15 } })) // yapışkan not
  // masa lambası
  const lamp = G(cyl(0.1, 0.12, 0.03, 0x3d4357, { y: 0.81 }), cyl(0.012, 0.012, 0.4, 0x3d4357, { y: 0.83 }), cyl(0.02, 0.1, 0.12, 0xffd166, { y: 1.2, o: { emissive: 0xffd166, emissiveIntensity: 0.25 } }))
  lamp.position.set(-0.98, 0, 0.1)
  g.add(lamp)
  const pot = G(cyl(0.07, 0.055, 0.07, 0xd98c6a, { y: 0.81, seg: 8 }), sphere(0.08, 0x5fbf6a, { y: 0.93 }))
  pot.position.set(0.35, 0, 0.3)
  g.add(pot)
  return g
}

export function makeChair(color = 0x7a86a8) {
  const g = new THREE.Group()
  g.add(cyl(0.05, 0.05, 0.3, 0x555b6e, { y: 0.13, seg: 8 }))
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const leg = box(0.34, 0.04, 0.05, 0x555b6e, { x: Math.cos(a) * 0.17, y: 0.07, z: Math.sin(a) * 0.17 })
    leg.rotation.y = -a
    g.add(leg)
    g.add(sphere(0.045, 0x2b3144, { x: Math.cos(a) * 0.34, y: 0.045, z: Math.sin(a) * 0.34, detail: 0 }))
  }
  g.add(box(0.62, 0.1, 0.6, color, { y: 0.43, r: 0.08 }))
  g.add(box(0.58, 0.55, 0.1, color, { y: 0.55, z: -0.28, r: 0.08 }))
  g.add(box(0.3, 0.14, 0.09, color, { y: 1.05, z: -0.28, r: 0.05 }))
  for (const s of [-1, 1]) {
    g.add(box(0.05, 0.05, 0.4, 0x3d4357, { x: s * 0.33, y: 0.68, z: -0.05 }))
    g.add(box(0.05, 0.2, 0.05, 0x3d4357, { x: s * 0.33, y: 0.5, z: 0.1 }))
  }
  return g
}

export function makePlant(s = 1, kind = 0) {
  const g = new THREE.Group()
  g.add(cyl(0.27, 0.2, 0.36, [0xd98c6a, 0xe9e4da, 0x8a9bd6][kind % 3], { seg: 8 }))
  g.add(cyl(0.25, 0.25, 0.03, 0x5a3f2e, { y: 0.35, seg: 8 }))
  if (kind % 3 === 1) { // yılan bitkisi
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      const l = cyl(0.02, 0.09, 0.9 + (i % 3) * 0.18, i % 2 ? 0x3f9a58 : 0x56b26f, { x: Math.cos(a) * 0.1, y: 0.36, z: Math.sin(a) * 0.1, seg: 4 })
      l.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12)
      g.add(l)
    }
  } else {
    g.add(sphere(0.34, 0x5fbf6a, { y: 0.7 }))
    g.add(sphere(0.24, 0x7ad37f, { x: 0.2, y: 1.0, z: 0.05 }))
    g.add(sphere(0.22, 0x4fae5a, { x: -0.17, y: 0.95, z: -0.1 }))
    g.add(sphere(0.18, 0x8fe08f, { x: 0.02, y: 1.2, z: 0.0 }))
    if (kind % 3 === 2) { for (let i = 0; i < 4; i++) g.add(sphere(0.06, 0xff7aa2, { x: Math.cos(i * 1.7) * 0.3, y: 0.85 + (i % 2) * 0.3, z: Math.sin(i * 1.7) * 0.3, detail: 0 })) }
  }
  g.scale.setScalar(s)
  return g
}

export function makeSofa(w = 2.2, color = 0xf08aa8) {
  const g = new THREE.Group()
  g.add(box(w, 0.28, 0.9, 0x6b4a56, { y: 0.1, r: 0.06 }))
  g.add(box(w - 0.4, 0.2, 0.7, color, { y: 0.34, z: 0.06, r: 0.1 }))
  g.add(box(w, 0.6, 0.24, color, { y: 0.3, z: -0.34, r: 0.1 }))
  for (const s of [-1, 1]) g.add(box(0.22, 0.5, 0.9, color, { x: s * (w / 2 - 0.11), y: 0.2, r: 0.1 }))
  for (const s of [-1, 1]) {
    const p = box(0.34, 0.34, 0.12, s > 0 ? 0xffd166 : 0x7ad3c6, { x: s * (w / 2 - 0.55), y: 0.52, z: -0.18, r: 0.06 })
    p.rotation.z = s * 0.2
    g.add(p)
  }
  return g
}

export function makeTable(w, d, color = 0xf3e3cf) {
  const g = new THREE.Group()
  g.add(box(w, 0.09, d, color, { y: 0.72, r: 0.07 }))
  g.add(box(w - 0.3, 0.05, d - 0.3, 0xcaa985, { y: 0.67 }))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.1, 0.68, 0.1, 0xb9a48c, { x: sx * (w / 2 - 0.22), z: sz * (d / 2 - 0.22) }))
  return g
}

export function makeBoard(w, h, kind = 'whiteboard') {
  const g = new THREE.Group()
  g.add(box(w, h, 0.07, 0x9aa3b5, { y: 0.6, r: 0.03 }))
  const face = plane(w - 0.14, h - 0.14, kind === 'whiteboard' ? mat(0xffffff, { flatShading: false }) : (() => { const m = new THREE.MeshBasicMaterial({ map: boardTexture(kind), toneMapped: false }); if (kind === 'mind' || kind === 'scribble') m.userData.noGlow = true; return m })(), { y: 0.6 + h / 2, z: 0.04 })
  g.add(face)
  for (const sx of [-1, 1]) g.add(box(0.07, 0.62, 0.07, 0x7a8296, { x: sx * (w / 2 - 0.12) }))
  g.add(box(w - 0.3, 0.04, 0.1, 0x7a8296, { y: 0.58, z: 0.05 })) // kalemlik
  return g
}

export function makeBookcase(w = 1.8, h = 1.9, seed = 1) {
  const g = new THREE.Group()
  const R = rng(seed)
  g.add(box(w, h, 0.05, 0xb98d62, { z: -0.17 }))
  for (const s of [-1, 1]) g.add(box(0.05, h, 0.4, 0xc99b6d, { x: s * (w / 2 - 0.025) }))
  const rows = 4
  for (let r = 0; r <= rows; r++) g.add(box(w, 0.05, 0.4, 0xc99b6d, { y: r * ((h - 0.05) / rows) }))
  const pal = [0xff6b6b, 0x4a7cff, 0xffd166, 0x4cc38a, 0xb48cf2, 0xff9f5a, 0x7ad3c6]
  for (let r = 0; r < rows; r++) {
    let x = -w / 2 + 0.1
    while (x < w / 2 - 0.15) {
      const bw = 0.06 + R() * 0.06, bh = 0.28 + R() * 0.16
      if (R() > 0.15) g.add(box(bw, bh, 0.26, pal[Math.floor(R() * pal.length)], { x: x + bw / 2, y: 0.05 + r * ((h - 0.05) / rows), z: -0.02, r: 0.01 }))
      x += bw + 0.01 + (R() > 0.85 ? 0.2 : 0)
    }
  }
  return g
}

export function makeWaterCooler() {
  const g = new THREE.Group()
  g.add(box(0.5, 0.95, 0.45, 0xe9eef5, { r: 0.06 }))
  g.add(cyl(0.2, 0.2, 0.5, 0x9fd8ff, { y: 0.95, o: { transparent: true, opacity: 0.75 } }))
  g.add(sphere(0.2, 0x9fd8ff, { y: 1.45, o: { transparent: true, opacity: 0.75 } }))
  g.add(box(0.06, 0.06, 0.08, 0x4a7cff, { x: -0.1, y: 0.75, z: 0.24 }))
  g.add(box(0.06, 0.06, 0.08, 0xff6b6b, { x: 0.1, y: 0.75, z: 0.24 }))
  return g
}
export function makePrinter() {
  const g = new THREE.Group()
  g.add(box(0.8, 0.5, 0.6, 0xdde3ee, { y: 0.75, r: 0.05 }))
  g.add(box(0.8, 0.1, 0.62, 0x9aa3b5, { y: 1.25 }))
  g.add(box(0.5, 0.03, 0.3, 0xffffff, { y: 0.9, z: 0.4 }))
  g.add(box(0.2, 0.08, 0.04, 0x2c3140, { x: 0.22, y: 1.05, z: 0.31 }))
  g.add(sphere(0.02, 0x7ee787, { x: 0.3, y: 1.1, z: 0.32, o: { emissive: 0x7ee787, emissiveIntensity: 1 }, detail: 0 }))
  g.add(box(0.9, 0.75, 0.7, 0xb9c1d2, { r: 0.04 }))
  return g
}
export function makeLamp() {
  const g = new THREE.Group()
  g.add(cyl(0.2, 0.22, 0.04, 0x3d4357))
  g.add(cyl(0.02, 0.02, 1.5, 0x3d4357, { y: 0.04 }))
  g.add(cyl(0.12, 0.28, 0.32, 0xfff0b8, { y: 1.5, o: { emissive: 0xffe9a0, emissiveIntensity: 0.4 } }))
  return g
}
export function makeBench(w = 2) {
  const g = new THREE.Group()
  g.add(box(w, 0.1, 0.55, 0xc99b6d, { y: 0.45, r: 0.04 }))
  g.add(box(w, 0.4, 0.07, 0xc99b6d, { y: 0.55, z: -0.25 }))
  for (const s of [-1, 1]) g.add(box(0.07, 0.45, 0.45, 0x555b6e, { x: s * (w / 2 - 0.1) }))
  return g
}
export function makeExtinguisher() {
  return G(cyl(0.09, 0.09, 0.4, 0xe2493f, { seg: 8 }), cyl(0.03, 0.03, 0.1, 0x2c3140, { y: 0.4 }), box(0.1, 0.03, 0.03, 0x2c3140, { x: 0.05, y: 0.5 }))
}
export function makeVending() {
  const g = new THREE.Group()
  g.add(box(1.0, 1.9, 0.8, 0x3a6fd8, { r: 0.06 }))
  g.add(box(0.7, 1.1, 0.04, 0xcfe8ff, { x: -0.08, y: 0.65, z: 0.4, o: { emissive: 0x9fd0ff, emissiveIntensity: 0.4 } }))
  const pal = [0xff6b6b, 0xffd166, 0x4cc38a, 0xb48cf2]
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) g.add(box(0.12, 0.16, 0.05, pal[(r + c) % 4], { x: -0.28 + c * 0.17, y: 0.8 + r * 0.24, z: 0.42, r: 0.02 }))
  g.add(box(0.14, 0.5, 0.04, 0x2c3140, { x: 0.38, y: 0.9, z: 0.4 }))
  return g
}
export function makeFridge() {
  const g = new THREE.Group()
  g.add(box(0.9, 1.9, 0.8, 0xe9eef5, { r: 0.08 }))
  g.add(box(0.9, 0.025, 0.02, 0x9aa3b5, { y: 1.25, z: 0.4 }))
  g.add(box(0.05, 0.5, 0.05, 0x8a93a6, { x: 0.32, y: 1.4, z: 0.43 }))
  g.add(box(0.05, 0.4, 0.05, 0x8a93a6, { x: 0.32, y: 0.7, z: 0.43 }))
  for (let i = 0; i < 3; i++) g.add(box(0.12, 0.12, 0.02, [0xff6b6b, 0x4a7cff, 0xffd166][i], { x: -0.25 + i * 0.16, y: 1.5, z: 0.41 })) // mıknatıs
  return g
}
export function makeCounter(w) {
  const g = new THREE.Group()
  g.add(box(w, 0.85, 0.7, 0xf3d9a8, { r: 0.04 }))
  for (let i = 0; i < Math.floor(w / 1.0); i++) {
    g.add(box(0.9, 0.7, 0.03, 0xe6c88f, { x: -w / 2 + 0.5 + i * 1.0, y: 0.08, z: 0.36 }))
    g.add(box(0.04, 0.2, 0.03, 0x7a8296, { x: -w / 2 + 0.85 + i * 1.0, y: 0.5, z: 0.38 }))
  }
  g.add(box(w + 0.06, 0.06, 0.76, 0xffffff, { y: 0.85, r: 0.03 }))
  return g
}
export function makeCoffee() {
  const g = new THREE.Group()
  g.add(box(0.42, 0.5, 0.35, 0x4a4f5c, { y: 0.91 }))
  g.add(box(0.28, 0.06, 0.2, 0xff6b6b, { y: 1.35, z: 0.03 }))
  g.add(box(0.3, 0.03, 0.2, 0x2c3140, { y: 0.92, z: 0.1 }))
  g.add(cyl(0.05, 0.04, 0.08, 0xffffff, { y: 0.95, z: 0.1, seg: 8 }))
  return g
}
export function makeMicrowave() {
  const g = new THREE.Group()
  g.add(box(0.55, 0.32, 0.4, 0xdfe5ef, { y: 0.91, r: 0.04 }))
  g.add(box(0.36, 0.22, 0.02, 0x2c3140, { x: -0.07, y: 0.96, z: 0.21 }))
  g.add(box(0.08, 0.2, 0.02, 0x9aa3b5, { x: 0.19, y: 0.97, z: 0.21 }))
  return g
}
export function makeStool(color = 0xf0b44a) {
  const g = new THREE.Group()
  g.add(cyl(0.22, 0.22, 0.08, color, { y: 0.55, seg: 10 }))
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + 0.78; g.add(box(0.04, 0.55, 0.04, 0x555b6e, { x: Math.cos(a) * 0.15, z: Math.sin(a) * 0.15 })) }
  return g
}
export function makeToilet() {
  const g = new THREE.Group()
  g.add(box(0.5, 0.45, 0.2, 0xffffff, { z: -0.3, y: 0.25, r: 0.06 }))
  g.add(cyl(0.2, 0.15, 0.4, 0xffffff, { z: 0.0, seg: 12 }))
  g.add(cyl(0.22, 0.22, 0.04, 0xf0f4fa, { y: 0.4, seg: 12 }))
  g.add(box(0.1, 0.12, 0.1, 0xffffff, { y: 0.7, z: -0.45 }))
  g.add(cyl(0.05, 0.05, 0.1, 0xf7f0e0, { x: 0.35, y: 0.7, z: -0.4, seg: 8 })) // tuvalet kağıdı
  return g
}
export function makeSink() {
  const g = new THREE.Group()
  g.add(box(0.7, 0.8, 0.45, 0xe9eef5, { r: 0.06 }))
  g.add(box(0.56, 0.04, 0.32, 0x9fd8ff, { y: 0.8 }))
  g.add(cyl(0.025, 0.025, 0.2, 0xaab3c5, { y: 0.84, z: -0.17 }))
  g.add(box(0.04, 0.04, 0.12, 0xaab3c5, { y: 1.02, z: -0.12 }))
  g.add(box(0.7, 0.55, 0.04, 0xcfe9ff, { y: 1.15, z: -0.23, o: { emissive: 0x6ab0e8, emissiveIntensity: 0.3 } })) // ayna
  g.add(box(0.74, 0.59, 0.03, 0xb9c1d2, { y: 1.13, z: -0.24 }))
  g.add(box(0.2, 0.28, 0.12, 0xdfe5ef, { x: 0.55, y: 0.95, z: -0.2 })) // el kurutma
  return g
}
export function makeStall() {
  const g = new THREE.Group()
  g.add(box(0.05, 1.3, 1.4, 0xbcd7e6, { y: 0.15 }))
  g.add(box(0.7, 1.25, 0.04, 0x9fc4dc, { x: 0.45, y: 0.15, z: 0.7 })) // kapı
  g.add(box(0.05, 0.1, 0.05, 0xff6b6b, { x: 0.8, y: 0.8, z: 0.74 }))
  return g
}
export function makeAshtray() {
  const g = new THREE.Group()
  g.add(cyl(0.2, 0.22, 0.05, 0x3d4357, { seg: 10 }))
  g.add(cyl(0.04, 0.04, 0.9, 0x3d4357, { y: 0.05, seg: 6 }))
  g.add(cyl(0.16, 0.14, 0.14, 0xaab3c5, { y: 0.95, seg: 10 }))
  g.add(cyl(0.13, 0.13, 0.02, 0x2c3140, { y: 1.08, seg: 10 }))
  for (let i = 0; i < 4; i++) g.add(box(0.015, 0.015, 0.07, 0xffffff, { x: Math.cos(i * 1.9) * 0.07, y: 1.09, z: Math.sin(i * 1.9) * 0.07, shadow: false }))
  return g
}
export function makeRug(w, d, color) {
  const g = new THREE.Group()
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.03, d, 2, 0.015), mat(color))
  m.position.y = 0.02; m.receiveShadow = true
  g.add(m)
  const b = new THREE.Mesh(new RoundedBoxGeometry(w - 0.35, 0.035, d - 0.35, 2, 0.015), mat(new THREE.Color(color).multiplyScalar(0.92).getHex()))
  b.position.y = 0.025
  g.add(b)
  return g
}
export function makeDoorFrame(horiz, width = 2.2, leaves = true) {
  const g = new THREE.Group()
  const hw = width / 2
  for (const s of [-1, 1]) g.add(box(0.08, 1.38, 0.26, 0xb98d62, { x: s * (hw + 0.04), r: 0.02 }))
  g.add(box(width + 0.16, 0.08, 0.26, 0xb98d62, { y: 1.36, r: 0.02 }))
  const leafList = !leaves ? [] : width > 2.6 ? [[-1, hw - 0.05], [1, hw - 0.05]] : [[-1, 1.0]]
  for (const [side, w] of leafList) {
    const leaf = box(w, 1.28, 0.06, 0xd9b48a, { y: 0, r: 0.02 })
    leaf.geometry.translate(side * w / 2, 0, 0)
    leaf.position.set(side * (hw - 0.02), 0.64, 0)
    leaf.rotation.y = side * -1.25
    g.add(leaf)
  }
  if (leaves) g.add(sphere(0.04, 0xffd166, { x: -0.18, y: 0.7, z: 0.3, detail: 0 }))
  if (!horiz) g.rotation.y = Math.PI / 2
  return g
}
export function makeLogoSign() {
  const g = new THREE.Group()
  g.add(box(2.6, 0.8, 0.1, 0xf08aa8, { y: 1.0, r: 0.05 }))
  g.add(plane(2.4, 0.6, new THREE.MeshBasicMaterial({ map: boardTexture('logo'), toneMapped: false }), { y: 1.4, z: 0.06 }))
  for (const s of [-1, 1]) g.add(box(0.07, 1.0, 0.07, 0x9aa3b5, { x: s * 1.2 }))
  return g
}

// ---- salon / sunucu / resepsiyon mobilyası ----
export function makePool() {
  const g = new THREE.Group()
  const wood = 0x4a2f20
  g.add(box(2.9, 0.3, 1.7, wood, { y: 0.6, r: 0.08 }))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.24, 0.62, 0.24, 0x3a2418, { x: sx * 1.25, z: sz * 0.68 }))
  g.add(plane(2.5, 1.3, mat(0x1f7a4a, { flatShading: false, roughness: 1 }), { y: 0.905, rx: -Math.PI / 2 }))
  g.add(box(2.9, 0.1, 0.2, wood, { y: 0.9, z: 0.75, r: 0.03 })); g.add(box(2.9, 0.1, 0.2, wood, { y: 0.9, z: -0.75, r: 0.03 }))
  g.add(box(0.2, 0.1, 1.3, wood, { y: 0.9, x: 1.35, r: 0.03 })); g.add(box(0.2, 0.1, 1.3, wood, { y: 0.9, x: -1.35, r: 0.03 }))
  for (const [x, z] of [[-1.3, -0.65], [1.3, -0.65], [-1.3, 0.65], [1.3, 0.65], [0, -0.7], [0, 0.7]]) g.add(cyl(0.07, 0.07, 0.02, 0x111111, { x, z, y: 0.91, seg: 8, shadow: false }))
  const cols = [0xffd166, 0x4a7cff, 0xff6b6b, 0x7a3fb5, 0xff9f5a, 0x2e8b57, 0x8b1a1a, 0x111111]
  let k = 0
  for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) g.add(sphere(0.032, cols[(k++) % 8], { x: 0.55 + r * 0.06, y: 0.94, z: (c - r / 2) * 0.065, detail: 0 }))
  g.add(sphere(0.032, 0xffffff, { x: -0.7, y: 0.94, z: 0.05, detail: 0 }))
  return g
}
export function makeFoosball() {
  const g = new THREE.Group()
  g.add(box(1.8, 0.34, 0.9, 0x2a5fa8, { y: 0.62, r: 0.05 }))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.12, 0.62, 0.12, 0x20232d, { x: sx * 0.8, z: sz * 0.36 }))
  g.add(plane(1.6, 0.7, mat(0x2e9a5a, { flatShading: false }), { y: 0.965, rx: -Math.PI / 2 }))
  for (let i = 0; i < 4; i++) {
    const x = -0.55 + i * 0.37
    const rod = cyl(0.012, 0.012, 1.3, 0xb8bcc8, { x, y: 1.02, z: 0, seg: 6 }); rod.rotation.x = Math.PI / 2; g.add(rod)
    g.add(box(0.04, 0.05, 0.24, 0xffffff, { x, y: 1.15, z: 0.68, shadow: false }))
    for (const z of [-0.18, 0.18]) g.add(box(0.07, 0.14, 0.05, i % 2 ? 0xe74c3c : 0xf1c40f, { x, y: 0.92, z, shadow: false }))
  }
  return g
}
export function makeRack(seed = 1) {
  const g = new THREE.Group()
  g.add(box(0.9, 2.0, 0.9, 0x1d2029, { r: 0.04 }))
  const tex = ctex('rack:' + (seed % 5), 128, 256, (c, w, h, R) => {
    c.fillStyle = '#12151c'; c.fillRect(0, 0, w, h)
    for (let y = 8; y < h - 8; y += 14) {
      c.fillStyle = '#232a36'; c.fillRect(6, y, w - 12, 10)
      for (let x = 12; x < w - 12; x += 10) { if (R() > 0.35) { c.fillStyle = ['#38e07a', '#38e07a', '#ffb02e', '#4aa8ff'][Math.floor(R() * 4)]; c.fillRect(x, y + 3, 4, 4) } }
    }
  })
  g.add(plane(0.84, 1.9, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { y: 1.0, z: 0.455 }))
  return g
}
export function makeRecDesk() {
  const g = new THREE.Group()
  g.add(box(4.2, 1.05, 0.9, 0x6b4a32, { r: 0.05 }))
  for (let i = 0; i < 14; i++) g.add(box(0.06, 0.95, 0.03, 0x4a3022, { x: -1.95 + i * 0.3, y: 0.05, z: 0.46, shadow: false }))
  g.add(box(4.5, 0.08, 1.3, 0xefe6d8, { y: 1.05, r: 0.04 }))
  g.add(box(0.7, 0.04, 0.3, 0x2c3140, { x: -1, y: 1.13, z: -0.15 })); g.add(box(0.5, 0.3, 0.04, 0x2c3140, { x: -1, y: 1.17, z: -0.2 }))
  g.add(cyl(0.07, 0.07, 0.05, 0xffd166, { x: 1.1, y: 1.13, z: 0.2, seg: 10 }))
  return g
}
export function makeBar(w = 5) {
  const g = new THREE.Group()
  g.add(box(w, 1.05, 0.8, 0x3a2418, { r: 0.04 }))
  g.add(box(w + 0.1, 0.08, 0.95, 0xe9e4da, { y: 1.05, r: 0.03 }))
  const cols = [0x4cc38a, 0xff6b6b, 0xffd166, 0x79c0ff]
  for (let i = 0; i < 5; i++) g.add(cyl(0.04, 0.045, 0.28, cols[i % 4], { x: -w / 2 + 0.6 + i * 0.5, y: 1.13, z: -0.15, seg: 6, shadow: false }))
  return g
}
export function makeWallTV(w = 1.6, h = 0.9, kind = 'chart') {
  const g = new THREE.Group()
  g.add(box(w + 0.08, h + 0.08, 0.05, 0x14161c, { y: -h / 2 - 0.04, r: 0.02 }))
  g.add(plane(w, h, new THREE.MeshBasicMaterial({ map: screenTexture(kind), toneMapped: false }), { y: 0, z: 0.03 }))
  return g
}
export function makePartition(len = 1.0, h = 1.15, color = 0x6f7f96) {
  const g = new THREE.Group()
  g.add(box(0.06, h, len, color, { r: 0.02 }))
  g.add(box(0.09, 0.05, len + 0.02, 0x2c3140, { y: h, r: 0.01 }))
  return g
}
export function makeCue() {
  const g = new THREE.Group()
  const c = cyl(0.012, 0.02, 1.45, 0xd9b48a, { seg: 5, shadow: false }); c.rotation.x = Math.PI / 2; c.position.set(0, 0, 0.45)
  g.add(c)
  g.add(box(0.02, 0.02, 0.06, 0x4a7cff, { z: 1.16, shadow: false }))
  return g
}

// ======================= Etiketler =======================
const roundRect = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() }

function drawNameLabel(cv, name, role, color) {
  const c = cv.getContext('2d')
  c.clearRect(0, 0, cv.width, cv.height)
  c.fillStyle = 'rgba(255,255,255,0.97)'; roundRect(c, 6, 6, 308, 100, 30); c.fill()
  c.lineWidth = 6; c.strokeStyle = css(color); c.stroke()
  c.textAlign = 'center'; c.fillStyle = '#22283a'
  let size = 44
  c.font = `700 ${size}px system-ui, sans-serif`
  while (c.measureText(name).width > 280 && size > 24) { size -= 2; c.font = `700 ${size}px system-ui, sans-serif` }
  c.fillText(name, 160, 55)
  c.fillStyle = '#6b7388'; c.font = '500 26px system-ui, sans-serif'
  let r = role; while (c.measureText(r).width > 280 && r.length > 3) r = r.slice(0, -2)
  c.fillText(r === role ? role : r + '…', 160, 88)
}

export function makeNameLabel(name, role, color) {
  const cv = document.createElement('canvas')
  cv.width = 320; cv.height = 112
  drawNameLabel(cv, name, role, color)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }))
  s.scale.set(2.5, 0.875, 1)
  s.renderOrder = 10
  s.userData.cv = cv
  return s
}

// Ad/rol değişince etiketi yeniden çiz
export function setNameLabel(sprite, name, role, color) {
  drawNameLabel(sprite.userData.cv, name, role, color)
  sprite.material.map.needsUpdate = true
}

// Görev sonucu için konuşma balonu
export function makeBubble(text) {
  const cv = document.createElement('canvas')
  cv.width = 512; cv.height = 256
  const c = cv.getContext('2d')
  c.fillStyle = 'rgba(255,255,255,0.97)'; roundRect(c, 8, 8, 496, 200, 28); c.fill()
  c.beginPath(); c.moveTo(236, 206); c.lineTo(256, 246); c.lineTo(276, 206); c.closePath(); c.fill()
  c.lineWidth = 5; c.strokeStyle = '#7cc4ff'; roundRect(c, 8, 8, 496, 200, 28); c.stroke()
  c.fillStyle = '#22283a'; c.font = '500 30px system-ui, sans-serif'; c.textAlign = 'left'
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ')
  const lines = []; let cur = ''
  for (const w of words) {
    if (c.measureText((cur + ' ' + w).trim()).width > 460) { lines.push(cur); cur = w } else cur = (cur + ' ' + w).trim()
    if (lines.length === 4) break
  }
  if (lines.length < 4 && cur) lines.push(cur)
  else if (lines.length === 4) lines[3] = lines[3].replace(/.{0,2}$/, '…')
  lines.slice(0, 4).forEach((l, i) => c.fillText(l, 28, 56 + i * 40))
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }))
  s.scale.set(3.2, 1.6, 1)
  s.renderOrder = 11
  return s
}

export function makeRoomLabel(text) {
  const cv = document.createElement('canvas')
  cv.width = 512; cv.height = 96
  const c = cv.getContext('2d')
  c.font = '700 54px system-ui, sans-serif'; c.textAlign = 'left'; c.fillStyle = 'rgba(40,48,70,0.55)'
  c.fillText(text.toLocaleUpperCase('tr-TR'), 8, 66)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.12, 0.96), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.04
  return m
}
export function iconTexture(icon) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const c = cv.getContext('2d')
  c.font = '84px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(icon, 64, 70)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ======================= Robot =======================
export function makeRobot(agent) {
  const g = new THREE.Group()
  const rig = new THREE.Group() // kalça + bacaklar + üst gövde (ayağa kalkınca yükselir)
  g.add(rig)
  const upper = new THREE.Group() // gövde + kafa + kollar (nefes alır)
  rig.add(upper)
  const c = agent.color
  const dark = 0x2b3144, metal = 0x9aa3b5, light = new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.35).getHex()

  // bacaklar: kalça ekleminden döner; oturur (s=0) ya da ayakta (s=1)
  rig.add(box(0.6, 0.16, 0.44, dark, { y: 0.52, z: 0, r: 0.06 }))
  const hips = [], knees = []
  for (const s of [-1, 1]) {
    const hip = new THREE.Group()
    hip.position.set(s * 0.17, 0.62, 0)
    hip.add(box(0.22, 0.18, 0.56, c, { y: -0.09, z: 0.28, r: 0.07 }))
    const knee = new THREE.Group()
    knee.position.set(0, 0, 0.56)
    knee.add(sphere(0.1, metal, { detail: 0 }))
    knee.add(box(0.19, 0.52, 0.19, c, { y: -0.56, z: 0.02, r: 0.06 }))
    knee.add(box(0.23, 0.1, 0.34, dark, { y: -0.62, z: 0.1, r: 0.04 }))
    knee.add(box(0.12, 0.03, 0.1, light, { y: -0.52, z: 0.2, shadow: false }))
    hip.add(knee)
    rig.add(hip)
    hips.push(hip); knees.push(knee)
  }

  // gövde
  upper.add(box(0.66, 0.72, 0.48, c, { y: 0.66, r: 0.16 }))
  upper.add(box(0.7, 0.12, 0.5, dark, { y: 0.62, r: 0.05 })) // kemer
  upper.add(box(0.12, 0.12, 0.05, 0xffd166, { y: 0.62, z: 0.25, r: 0.02 })) // toka
  upper.add(box(0.5, 0.36, 0.04, dark, { y: 0.86, z: 0.235, r: 0.05 })) // göğüs paneli
  const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: iconTexture(agent.icon), transparent: true }))
  icon.position.set(0, 1.04, 0.262)
  upper.add(icon)
  ;[0x7ee787, 0xffd166, 0xff7a7a].forEach((col, i) => upper.add(sphere(0.025, col, { x: -0.12 + i * 0.12, y: 0.93, z: 0.26, o: { emissive: col, emissiveIntensity: 0.9 }, detail: 0 })))
  upper.add(box(0.46, 0.1, 0.04, light, { y: 1.18, z: 0.24, r: 0.02, shadow: false })) // omuz şeridi
  for (let i = 0; i < 3; i++) upper.add(box(0.36, 0.025, 0.04, dark, { y: 0.78 + i * 0.07, z: -0.25 })) // sırt ızgarası
  upper.add(box(0.36, 0.34, 0.12, metal, { y: 0.86, z: -0.29, r: 0.04 })) // sırt çantası
  upper.add(cyl(0.015, 0.015, 0.2, metal, { x: 0.22, y: 1.3, z: -0.28, seg: 5 }))

  // boyun + kafa
  upper.add(cyl(0.1, 0.12, 0.12, dark, { y: 1.36, seg: 8 }))
  const head = new THREE.Group()
  head.position.y = 1.46
  head.add(box(0.8, 0.56, 0.62, c, { r: 0.2 }))
  head.add(box(0.64, 0.34, 0.06, dark, { y: 0.1, z: 0.3, r: 0.1 })) // visor
  head.add(box(0.68, 0.38, 0.03, light, { y: 0.08, z: 0.285, r: 0.12, shadow: false })) // visor çerçevesi
  const eyes = []
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.03), new THREE.MeshBasicMaterial({ color: 0x9dffd0 }))
    e.position.set(sx * 0.16, 0.3, 0.335)
    head.add(e); eyes.push(e)
    head.add(sphere(0.045, 0xff9aa8, { x: sx * 0.26, y: 0.2, z: 0.33, o: { transparent: true, opacity: 0.6 }, detail: 0 })) // yanak
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0x9dffd0 }))
  mouth.position.set(0, 0.18, 0.335)
  head.add(mouth)
  eyes.push(mouth)
  for (const sx of [-1, 1]) { // kulak
    const e1 = cyl(0.12, 0.12, 0.1, dark, { x: sx * 0.44, y: 0.28, seg: 10 }); e1.rotation.z = Math.PI / 2
    const e2 = cyl(0.07, 0.07, 0.06, light, { x: sx * 0.48, y: 0.28, seg: 10, shadow: false }); e2.rotation.z = Math.PI / 2
    head.add(e1, e2)
  }
  head.add(cyl(0.025, 0.025, 0.22, metal, { y: 0.56, seg: 6 })) // anten
  const ball = sphere(0.075, 0x9dffd0, { y: 0.82, o: { emissive: 0x9dffd0, emissiveIntensity: 1 } })
  head.add(ball)
  head.add(torus(0.09, 0.015, metal, { y: 0.62, rx: Math.PI / 2 }))

  // role göre aksesuar
  const room = agent.room
  if (room === 'research') {
    for (const sx of [-1, 1]) head.add(torus(0.1, 0.018, 0x2c3140, { x: sx * 0.16, y: 0.3, z: 0.36 }))
    head.add(box(0.1, 0.02, 0.02, 0x2c3140, { y: 0.31, z: 0.36 }))
    const lens = cyl(0.06, 0.06, 0.02, 0xffd166, { x: 0.3, y: 0.7, z: 0.28, seg: 12 }); lens.rotation.x = Math.PI / 2; upper.add(lens)
  } else if (room === 'dev') {
    head.add(torus(0.42, 0.035, 0x2c3140, { y: 0.3, arc: Math.PI }))
    for (const sx of [-1, 1]) head.add(box(0.12, 0.24, 0.22, 0x2c3140, { x: sx * 0.5, y: 0.16, r: 0.05 }))
    upper.add(box(0.18, 0.06, 0.02, 0x4a7cff, { x: -0.2, y: 0.76, z: 0.26, shadow: false }))
  } else if (room === 'writing') {
    const beret = sphere(0.34, 0xd9534f, { y: 0.56 }); beret.scale.set(1, 0.32, 1); head.add(beret)
    head.add(sphere(0.05, 0xd9534f, { y: 0.74, detail: 0 }))
    const pen = cyl(0.015, 0.015, 0.3, 0x2c3140, { x: 0.48, y: 0.32, z: -0.05, seg: 5 }); pen.rotation.z = -0.4; head.add(pen)
  } else if (room === 'review') {
    head.add(box(0.74, 0.1, 0.5, 0x2c3140, { y: 0.52, r: 0.05 }))
    head.add(box(0.5, 0.04, 0.26, 0x2c3140, { y: 0.54, z: 0.38, r: 0.02 }))
    head.add(sphere(0.05, 0xffd166, { y: 0.6, z: 0.26, detail: 0 }))
    const badge = cyl(0.1, 0.1, 0.03, 0xffd166, { x: 0.18, y: 0.95, z: 0.27, seg: 5 }); badge.rotation.x = Math.PI / 2; upper.add(badge)
  } else if (room === 'exec') {
    upper.add(box(0.1, 0.3, 0.03, 0x2c3140, { y: 0.72, z: 0.255, r: 0.01 }))
    upper.add(box(0.16, 0.1, 0.04, 0xffffff, { y: 1.12, z: 0.25, r: 0.02 }))
    ball.material = ball.material.clone()
    head.add(sphere(0.09, 0xffd166, { y: 0.66, detail: 0, o: { emissive: 0xffb400, emissiveIntensity: 0.5 } }))
  }
  upper.add(head)

  // kollar: omuz + dirsek eklemli; klavyeye uzanır, elde sigara/fincan/yemek tutabilir
  const arms = [], elbows = []
  for (const sx of [-1, 1]) {
    const a = new THREE.Group()
    a.rotation.order = 'YXZ'
    a.position.set(sx * 0.42, 1.18, 0.05)
    a.add(sphere(0.12, metal, { detail: 0 }))
    a.add(box(0.17, 0.17, 0.4, c, { y: -0.085, z: 0.2, r: 0.07 }))
    const e = new THREE.Group()
    e.position.set(0, 0, 0.42)
    e.add(sphere(0.085, metal, { detail: 0 }))
    e.add(box(0.15, 0.12, 0.34, c, { y: -0.06, z: 0.24, r: 0.05 }))
    e.add(box(0.2, 0.08, 0.16, dark, { y: -0.04, z: 0.46, r: 0.04 })) // el
    a.add(e)
    a.rotation.x = 0.55
    upper.add(a)
    arms.push(a); elbows.push(e)
  }
  // el aksesuarları (sağ el): varsayılan gizli
  const hand = elbows[1]
  const cig = new THREE.Group()
  cig.add(box(0.035, 0.035, 0.2, 0xffffff, { y: -0.02, z: 0.1, shadow: false }))
  cig.add(box(0.036, 0.036, 0.05, 0xe8a24a, { y: -0.02, z: 0.02, shadow: false }))
  const cigTip = new THREE.Object3D()
  cigTip.position.set(0, 0, 0.62)
  const ember = sphere(0.03, 0xff5a1f, { z: 0.0, o: { emissive: 0xff4010, emissiveIntensity: 1.5 }, detail: 0 })
  ember.position.set(0, 0, 0.0)
  cigTip.add(ember)
  cig.position.set(0, 0.0, 0.5)
  cig.add(cigTip); cigTip.position.set(0, 0, 0.2)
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
  for (const p of [cig, cup, food]) { p.visible = false; hand.add(p) }

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, side: THREE.DoubleSide }))
  ring.rotation.x = -Math.PI / 2
  ring.position.set(0, 0.05, 0.3)
  ring.visible = false
  g.add(ring)

  const label = makeNameLabel(agent.name, agent.role, c)
  label.position.y = 2.85
  g.add(label)

  g.userData = { agentId: agent.id, rig, body: upper, head, eyes, ball, arms, elbows, hips, knees, props: { cig, cup, food }, cigTip, stand: 0, ring, label, status: 'idle', phase: Math.random() * 6.28, blinkAt: 1 + Math.random() * 4 }
  g.traverse(o => { if (o.isMesh) o.userData.agentId = agent.id })
  return g
}
