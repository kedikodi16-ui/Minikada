// Bina: zemin, duvarlar, kapılar, mobilya ve teras — hepsi layout.js verisinden çizilir.
import * as THREE from 'three'
import { ROOMS, CORRIDORS, WALLS, DESKS, FURN, FOOT, TERRACE, FLOOR } from './layout.js'
import { AGENTS } from './agents.js'
import * as M from './models.js'

const GLASS = new THREE.MeshStandardMaterial({ color: 0xbfd9e8, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0.2, depthWrite: false })
const WALL_CREAM = 0xf3eee6
const WALL_WOOD = 0x4a3326
const CAP = 0x8e7a66
const WINDOW = new THREE.MeshStandardMaterial({ color: 0xbfd8ec, emissive: 0xffe0a8, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.1 })

export function buildBuilding({ scene }) {
  const add = o => { scene.add(o); return o }
  const put = (obj, x, z, ry = 0, y = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; return add(obj) }

  // ---------- zeminler ----------
  const slab = M.box(FLOOR.w + 1.4, 0.6, FLOOR.d + 1.4, 0xc9d3e3, { x: FLOOR.w / 2, z: FLOOR.d / 2, y: -0.62, r: 0.2 })
  add(slab)
  function floorPlate(r, kind, color) {
    add(M.box(r.w, 0.1, r.d, 0xe9edf5, { x: r.x + r.w / 2, z: r.z + r.d / 2, y: -0.15, r: 0.02, shadow: false })) // üst yüz y=-0.05: dokulu düzlemle z-çakışması olmasın
    const top = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), M.floorMaterial(kind, color, r.w, r.d))
    top.rotation.x = -Math.PI / 2
    top.position.set(r.x + r.w / 2, 0.002, r.z + r.d / 2)
    top.receiveShadow = true
    add(top)
  }
  for (const c of CORRIDORS) floorPlate(c, 'tiles', c.floor)
  for (const r of ROOMS) floorPlate(r, r.kind, r.floor)

  // ---------- duvarlar ----------
  function wallSeg(w, s, e) {
    const horiz = w.z1 === w.z2
    const len = e - s
    const cx = horiz ? (s + e) / 2 : w.x1, cz = horiz ? w.z1 : (s + e) / 2
    const dims = (t, h) => horiz ? [len + t, h, t] : [t, h, len + t]
    if (w.type === 'outer') {
      add(M.box(...dims(0.3, 2.7), WALL_WOOD, { x: cx, z: cz, y: 0, r: 0.04 }))
      add(M.box(...dims(0.38, 0.08), CAP, { x: cx, z: cz, y: 2.7, r: 0.02 }))
      // pencereler (gece sıcak ışık verir): duvarın iç yüzünde
      for (let o = s + 2.2; o < e - 1.2; o += 5) {
        const wx = horiz ? o : w.x1 + (w.x1 === 0 ? 0.17 : -0.17), wz = horiz ? w.z1 + (w.z1 === 0 ? 0.17 : -0.17) : o
        const win = new THREE.Mesh(new THREE.BoxGeometry(...(horiz ? [2.0, 1.1, 0.04] : [0.04, 1.1, 2.0])), WINDOW); win.position.set(wx, 1.45, wz); add(win)
        add(M.box(...(horiz ? [2.1, 0.05, 0.06] : [0.06, 0.05, 2.1]), 0x2a1d14, { x: wx, z: wz, y: 1.43, shadow: false, r: 0.01 }))
        add(M.box(...(horiz ? [0.05, 1.15, 0.06] : [0.06, 1.15, 0.05]), 0x2a1d14, { x: wx, z: wz, y: 0.88, shadow: false, r: 0.01 }))
      }
      // iç yüz: koyu ahşap panel çizgileri
      const n = Math.floor(len / 0.9)
      for (let i = 0; i < n; i++) {
        const off = s + 0.45 + i * 0.9
        add(M.box(...(horiz ? [0.04, 2.3, 0.04] : [0.04, 2.3, 0.04]), 0x35241a, { x: horiz ? off : w.x1 + (w.x1 === 0 ? 0.17 : -0.17), z: horiz ? w.z1 + (w.z1 === 0 ? 0.17 : -0.17) : off, y: 0.2, shadow: false, r: 0.01 }))
      }
    } else if (w.type === 'low') {
      add(M.box(...dims(0.25, 1.15), WALL_CREAM, { x: cx, z: cz, y: 0, r: 0.04 }))
      add(M.box(...dims(0.31, 0.06), 0x9db4d6, { x: cx, z: cz, y: 1.15, r: 0.02 }))
    } else { // glass
      add(M.box(...dims(0.16, 0.9), WALL_CREAM, { x: cx, z: cz, y: 0, r: 0.03 }))
      const pane = new THREE.Mesh(new THREE.BoxGeometry(...dims(0.04, 1.6)), GLASS)
      pane.position.set(cx, 0.9 + 0.8, cz)
      add(pane)
      add(M.box(...dims(0.1, 0.07), 0x555e70, { x: cx, z: cz, y: 2.5, r: 0.02 }))
      const posts = Math.max(1, Math.round(len / 2.4))
      for (let i = 0; i <= posts; i++) {
        const o = s + (len * i) / posts
        add(M.box(0.07, 1.6, 0.07, 0x555e70, { x: horiz ? o : w.x1, z: horiz ? w.z1 : o, y: 0.9, r: 0.01, shadow: false }))
      }
    }
  }
  for (const w of WALLS) {
    const horiz = w.z1 === w.z2
    const a = horiz ? w.x1 : w.z1, b = horiz ? w.x2 : w.z2
    const doors = (w.doors ?? []).map(d => [d.at - d.w / 2, d.at + d.w / 2]).sort((p, q) => p[0] - q[0])
    let from = a
    for (const [s, e] of doors) { if (s - from > 0.01) wallSeg(w, from, s); from = e }
    if (b - from > 0.01) wallSeg(w, from, b)
        for (const d of w.doors ?? []) {
      const f = M.makeDoorFrame(horiz, d.w, w.type === 'outer' || (w.type === 'low' && w.z1 !== FLOOR.d)) // iç cam kapıların kanadı yok; girişte kanatsız geniş çerçeve
      f.position.set(horiz ? d.at : w.x1, 0, horiz ? w.z1 : d.at)
      add(f)
    }
  }

  // ---------- etiketler ----------
  const roomById = Object.fromEntries(ROOMS.map(r => [r.id, r]))
  for (const r of ROOMS) {
    if (r.id === 'wc1' || r.id === 'wc2') { const l = M.makeRoomLabel('WC'); l.scale.setScalar(0.5); l.position.set(r.x + r.w / 2 + 0.3, 0.06, r.z + 2.6); add(l); continue }
    const s = Math.min(1, (r.w - 1.8) / 5.2)
    const lab = M.makeRoomLabel(r.name)
    lab.scale.setScalar(s)
    lab.position.set(r.x + 0.7 + 2.56 * s, 0.06, r.z + r.d - (r.accent ? 1.3 : 1.2))
    add(lab)
    if (r.accent) add(M.box(r.w - 0.3, 0.02, 0.2, r.accent, { x: r.x + r.w / 2, z: r.z + r.d - 0.25, y: 0.0, shadow: false, r: 0.005 })) // bölüm rengi şeridi
  }

  // ---------- masalar + sandalyeler (sandalyeler kalkınca geri çekilir) ----------
  const chairs = new Map()
  const CH = { research: 0x5a8bd6, dev: 0x4cae82, writing: 0xe49a4a, review: 0x9b79d6, exec: 0xd9777a }
  for (const [roomId, list] of Object.entries(DESKS)) {
    list.forEach(([x, z], i) => {
      put(M.makeDesk({ dual: roomId === 'dev', room: roomId }), x, z)
      const chair = put(M.makeChair(CH[roomId]), x, z - 1.0, 0)
      chair.userData.base = { z: z - 1.0, ry: 0 }
      chair.userData.noMerge = true
      const agent = AGENTS.find(a => a.room === roomId && a.desk === i)
      if (agent) chairs.set(agent.id, chair)
    })
  }

  // ---------- mobilya (FURN) ----------
  const colorOf = { chair: 0x4fb3a8 }
  const lap = (x, z, ry) => { const g = new THREE.Group(); g.add(M.box(0.5, 0.025, 0.34, 0xc9cfdd, { y: 0.81 })); const sc = M.box(0.5, 0.34, 0.025, 0x2c3140, { y: 0.83, z: -0.16 }); sc.rotation.x = -0.2; g.add(sc); put(g, x, z, ry) }
  for (const f of FURN) {
    const { t, x, z, ry = 0 } = f
    switch (t) {
      case 'plant': put(M.makePlant(1.0 + (f.kind === 1 ? 0.25 : 0), f.kind ?? 0), x, z, ry); break
      case 'ashtray': put(M.makeAshtray(), x, z, ry); break
      case 'lamp': put(M.makeLamp(), x, z, ry); break
      case 'bookcase': put(M.makeBookcase(f.w ?? 2, 1.9, Math.round(x * 7 + z)), x, z, ry); break
      case 'sofa': put(M.makeSofa(f.w ?? 2.2, f.color ?? [0xc9788f, 0xe99a8a, 0x7a9bc4][Math.round(x + z) % 3]), x, z, ry); break
      case 'table': put(M.makeTable(f.w ?? 1.6, f.d ?? 1.0, x < 22 ? 0xf0dcc0 : 0xfff0c0), x, z, ry); break
      case 'coffeetable': { const g = M.makeTable(f.w ?? 1.2, f.d ?? 0.7, 0xd9c2a0); g.scale.y = 0.55; put(g, x, z, ry); break }
      case 'rack': put(M.makeRack(f.seed ?? 1), x, z, ry); break
      case 'counter': put(M.makeCounter(f.w ?? 3), x, z, ry); break
      case 'fridge': put(M.makeFridge(), x, z, ry); break
      case 'vending': put(M.makeVending(), x, z, ry); break
      case 'microwave': put(M.makeMicrowave(), x, z, ry); break
      case 'coffee': put(M.makeCoffee(), x, z, ry); break
      case 'pool': put(M.makePool(), x, z, ry); break
      case 'foos': put(M.makeFoosball(), x, z, ry); break
      case 'recdesk': put(M.makeRecDesk(), x, z, ry); break
      case 'bar': put(M.makeBar(f.w ?? 5), x, z, ry); break
      case 'stool': put(M.makeStool(x > 40 ? 0x3a2418 : 0xf0b44a), x, z, ry); break
      case 'cooler': put(M.makeWaterCooler(), x, z, ry); break
      case 'printer': put(M.makePrinter(), x, z, ry); break
      case 'toilet': put(M.makeToilet(), x, z, ry); break
      case 'sink': put(M.makeSink(), x, z, ry); break
      case 'partition': put(M.makePartition(f.len ?? 1), x, z, ry); break
      case 'panel': add(M.box(f.w ?? 1.4, 1.2, f.d ?? 0.06, 0xbcd7e6, { x, z, y: 0.15, r: 0.01 })); break
      case 'bench': put(M.makeBench(f.w ?? 2), x, z, ry); break
      case 'rug': put(M.makeRug(f.w ?? 3, f.d ?? 2, f.color ?? 0xcccccc), x, z, ry); break
      case 'sign': put(M.makeLogoSign(), x, z, ry); break
      case 'tv': put(M.makeWallTV(f.w ?? 1.6, (f.w ?? 1.6) * 0.5625, f.kind ?? 'chart'), x, z, ry, f.y ?? 1.7); break
      case 'chair': put(M.makeChair(colorOf.chair), x, z, ry); break
      default: console.warn('bilinmeyen mobilya türü', t)
    }
  }
  // toplantı masası üstü
  for (const [x, z, ry] of [[4.2, 22.0, Math.PI], [6.4, 23.0, 0], [7.9, 22.0, Math.PI], [5.0, 72.0, Math.PI], [8.0, 73.0, 0], [10.2, 72.0, Math.PI], [34.0, 48.6, Math.PI], [37.0, 49.6, 0]]) lap(x, z, ry)

  // ---------- teras (batı): sigara alanı ----------
  {
    const T = TERRACE
    add(M.box(T.w + 0.4, 0.6, T.d + 0.4, 0xc9d3e3, { x: T.x + T.w / 2, z: T.z + T.d / 2, y: -0.62, r: 0.15 }))
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(T.w, T.d), M.floorMaterial('wood', 0xcfa97b, T.w, T.d))
    deck.rotation.x = -Math.PI / 2
    deck.position.set(T.x + T.w / 2, 0.01, T.z + T.d / 2)
    deck.receiveShadow = true
    add(deck)
    add(M.box(T.w, 0.12, T.d, 0xb88f63, { x: T.x + T.w / 2, z: T.z + T.d / 2, y: -0.12, r: 0.02, shadow: false }))
    const rail = (w, d, x, z) => add(M.box(w, 0.07, d, 0xe9edf5, { x, z, y: 0.85, r: 0.02 }))
    rail(T.w, 0.08, T.x + T.w / 2, T.z + 0.05); rail(T.w, 0.08, T.x + T.w / 2, T.z + T.d - 0.05); rail(0.08, T.d, T.x + 0.05, T.z + T.d / 2)
    for (let i = 0; i <= T.w; i++) for (const z of [T.z + 0.05, T.z + T.d - 0.05]) add(M.box(0.06, 0.9, 0.06, 0xc3ccdc, { x: T.x + 0.05 + i * (T.w - 0.1) / T.w, z, y: 0, r: 0.01 }))
    for (let i = 0; i <= 6; i++) add(M.box(0.06, 0.9, 0.06, 0xc3ccdc, { x: T.x + 0.05, z: T.z + 0.05 + (i * (T.d - 0.1)) / 6, y: 0, r: 0.01 }))
    const lab = M.makeRoomLabel('Sigara Alanı'); lab.scale.setScalar(0.62); lab.position.set(T.x + 3.4, 0.07, T.z + T.d - 1.5); add(lab)
  }
  return { chairs, roomById }
}
