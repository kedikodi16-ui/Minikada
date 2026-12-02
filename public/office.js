import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { FLOOR, ROOMS, CORRIDOR, DESKS, TERRACE } from './layout.js'
import { AGENTS, saveAgent } from './agents.js'
import * as M from './models.js'
import { createLife } from './life.js'
import { createTasks } from './tasks.js'
import { createEnv, QUALITY } from './env.js'
import { makeHuman } from './humans.js'

const canvas = document.getElementById('scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })

const scene = new THREE.Scene()

const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400)
const HOME_TARGET = new THREE.Vector3(FLOOR.w / 2 + 2.5, 0, FLOOR.d / 2 - 1)
const HOME_DIST = 92
const HOME_DIR = new THREE.Vector3(10, 50, 50).normalize()
camera.position.copy(HOME_TARGET).addScaledVector(HOME_DIR, HOME_DIST)

const controls = new OrbitControls(camera, canvas)
controls.target.copy(HOME_TARGET)
controls.enableDamping = true
controls.maxPolarAngle = 1.25
controls.minDistance = 8
controls.maxDistance = 100
controls.update()

// ---------- Dış ortam, ışık, gün/gece (env.js) ----------
const env = createEnv({ scene, renderer, camera, FLOOR, TERRACE })
env.setInteriorLights([[10, 6], [24, 6], [35, 6], [8, 22], [21, 22], [34, 20], [29, 22]])

// ---------- Zemin ve duvarlar ----------
const slab = M.box(FLOOR.w + 1.2, 0.6, FLOOR.d + 1.2, 0xc9d3e3, { x: FLOOR.w / 2, z: FLOOR.d / 2, y: -0.62, r: 0.2 })
scene.add(slab)

const FLOOR_KIND = { research: 'carpet', dev: 'carpet', writing: 'carpet', review: 'carpet', reception: 'wood', meeting: 'wood', exec: 'wood', kitchen: 'tiles', wc1: 'tiles', wc2: 'tiles', corridor: 'tiles' }
function floorPlate(r) {
  const base = M.box(r.w, 0.1, r.d, 0xe9edf5, { x: r.x + r.w / 2, z: r.z + r.d / 2, y: -0.1, r: 0.02, shadow: false })
  scene.add(base)
  const top = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), M.floorMaterial(FLOOR_KIND[r.id || 'corridor'], r.floor, r.w, r.d))
  top.rotation.x = -Math.PI / 2
  top.position.set(r.x + r.w / 2, 0.002, r.z + r.d / 2)
  top.receiveShadow = true
  scene.add(top)
}
floorPlate(CORRIDOR)
ROOMS.forEach(floorPlate)

const WALL_H = 1.25
const WALL_T = 0.22
const WALL_C = 0xfbf7f1
function wall(x1, z1, x2, z2, doorAt, doorW = 2.2) {
  const horiz = z1 === z2
  const a = horiz ? x1 : z1
  const b = horiz ? x2 : z2
  // doorAt: yok, tek kapı ya da birden çok kapı (dizi)
  const doors = (doorAt == null ? [] : Array.isArray(doorAt) ? [...doorAt] : [doorAt]).sort((p, q) => p - q)
  const segs = []
  let from = a
  for (const d of doors) { segs.push([from, d - doorW / 2]); from = d + doorW / 2 }
  segs.push([from, b])
  for (const [s, e] of segs) {
    if (e - s < 0.01) continue
    const len = e - s
    const cx = horiz ? (s + e) / 2 : x1
    const cz = horiz ? z1 : (s + e) / 2
    const w = M.box(horiz ? len + WALL_T : WALL_T, WALL_H, horiz ? WALL_T : len + WALL_T, WALL_C, { x: cx, z: cz, y: 0, r: 0.05 })
    scene.add(w)
    const cap = M.box(horiz ? len + WALL_T : WALL_T + 0.06, 0.06, horiz ? WALL_T + 0.06 : len + WALL_T, 0x9db4d6, { x: cx, z: cz, y: WALL_H, r: 0.02 })
    scene.add(cap)
  }
}
for (const r of ROOMS) {
  const d = r.door
  { const f = M.makeDoorFrame(true); f.position.set(d.at, 0, d.side === 'N' ? r.z : r.z + r.d); if (d.side === 'N') f.rotation.y = Math.PI; scene.add(f) }
  wall(r.x, r.z, r.x + r.w, r.z, d.side === 'N' ? d.at : null)
  wall(r.x, r.z + r.d, r.x + r.w, r.z + r.d, d.side === 'S' ? d.at : r.id === 'kitchen' ? [34, 38] : null) // mutfağın güneyi tuvalet kapılarına açılır
  wall(r.x, r.z, r.x, r.z + r.d)
  wall(r.x + r.w, r.z, r.x + r.w, r.z + r.d)
}
wall(0, CORRIDOR.z, 0, CORRIDOR.z + CORRIDOR.d)
wall(FLOOR.w, CORRIDOR.z, FLOOR.w, CORRIDOR.z + CORRIDOR.d, TERRACE.doorZ)
{ const f = M.makeDoorFrame(false); f.position.set(FLOOR.w, 0, TERRACE.doorZ); scene.add(f) }

const roomById = Object.fromEntries(ROOMS.map(r => [r.id, r]))
for (const r of ROOMS) {
  if (r.id.startsWith('wc')) continue
  const lab = M.makeRoomLabel(r.name)
  lab.position.set(r.x + 0.2 + 2.56, 0.06, r.z + r.d - 0.7)
  scene.add(lab)
}
{
  const l = M.makeRoomLabel('Tuvaletler')
  l.scale.setScalar(0.7)
  l.position.set(36 + 0.1, 0.06, 27.4)
  scene.add(l)
}

// ---------- Mobilya ----------
const put = (obj, x, z, ry = 0, y = 0) => {
  obj.position.set(x, y, z)
  obj.rotation.y = ry
  scene.add(obj)
  return obj
}

// masalar + sandalyeler (sandalyeler robotlar kalkınca geri çekilir)
const chairs = new Map()
for (const [roomId, list] of Object.entries(DESKS)) {
  list.forEach(([x, z], i) => {
    put(M.makeDesk({ dual: roomId === 'dev', room: roomId }), x, z)
    const chair = put(M.makeChair(roomId === 'exec' ? 0xd9777a : roomId === 'dev' ? 0x4cae82 : roomId === 'writing' ? 0xe49a4a : roomId === 'review' ? 0x9b79d6 : 0x5a8bd6), x, z - 1.0, Math.PI)
    chair.userData.base = { z: z - 1.0, ry: Math.PI }
    chair.userData.noMerge = true // robotlarla birlikte hareket eder
    const agent = AGENTS.find(a => a.room === roomId && a.desk === i)
    if (agent) chairs.set(agent.id, chair)
  })
}

// halılar
put(M.makeRug(5.2, 3.2, 0xbfd9f4), 7, 8.8)
put(M.makeRug(5.2, 3.2, 0xc9ecc2), 21, 8.8)
put(M.makeRug(4.4, 3.2, 0xffe0b0), 34, 8.8)

// araştırma ofisi
put(M.makeBoard(2.8, 1.1, 'mind'), 4, 0.45)
put(M.makeBookcase(2.2, 1.9, 3), 9.2, 0.35)
put(M.makeBookcase(1.8, 1.9, 5), 12.0, 0.35)
put(M.makePlant(1.1, 0), 0.8, 0.8); put(M.makePlant(1.0, 1), 13.2, 6.2)
put(M.makeLamp(), 0.7, 11.0)
// yazılım ofisi
put(M.makeBoard(3.4, 1.3, 'kanban'), 21, 0.45)
put(M.makeBoard(2.2, 1.0, 'slides'), 16.3, 0.45)
put(M.makePlant(1.1, 2), 14.8, 0.8); put(M.makePlant(1.1, 1), 27.2, 0.8)
put(M.makePrinter(), 26.4, 6.0, -Math.PI / 2)
put(M.makeLamp(), 14.7, 11.0)
// yazı odası
put(M.makeBoard(2.6, 1.1, 'scribble'), 34, 0.45)
put(M.makeBookcase(1.8, 1.9, 8), 29.4, 0.35)
put(M.makeBookcase(1.8, 1.9, 9), 38.6, 0.35)
put(M.makePlant(1.1, 0), 39.2, 11.0); put(M.makePlant(1.0, 2), 28.8, 11.0)

// resepsiyon
put(M.makeLogoSign(), 4, 16.5)
put(M.makeTable(3.6, 0.9, 0xf2c0d6), 4, 20.4)
put(M.makeChair(0xd96b9a), 4, 21.7, 0)
{
  const lap = new THREE.Group()
  lap.add(M.box(0.5, 0.025, 0.34, 0xc9cfdd, { y: 0.81 }))
  const scr = M.box(0.5, 0.34, 0.025, 0x2c3140, { y: 0.83, z: -0.16 }); scr.rotation.x = -0.2
  lap.add(scr)
  put(lap, 3.0, 20.4, Math.PI)
  put(M.cyl(0.09, 0.1, 0.05, 0xffd166), 5.2, 20.4, 0, 0.81)
}
put(M.makeSofa(2.2, 0xf08aa8), 2.3, 26.9, Math.PI)
put(M.makeSofa(2.2, 0xf08aa8), 5.8, 26.9, Math.PI)
put(M.makeTable(1.2, 0.7, 0xf2c0d6), 4, 24.6)
put(M.makePlant(1.4, 1), 0.9, 17.2); put(M.makePlant(1.4, 0), 7.1, 17.2)
put(M.makeRug(4.2, 2.4, 0xffffff), 4, 25.2)
put(M.makeLamp(), 7.2, 23.0)

// denetim odası
put(M.makeBoard(4.2, 1.5, 'report'), 12, 27.55, Math.PI)
put(M.makeBookcase(2.0, 1.9, 12), 9.2, 27.65, Math.PI)
put(M.makePlant(1.0, 2), 8.9, 17.2); put(M.makePlant(1.0, 1), 15.1, 17.2)
put(M.makeWaterCooler(), 15.2, 24.0, -Math.PI / 2)

// toplantı odası
put(M.makeRug(8.4, 4.8, 0xbfe4df), 21, 22)
put(M.makeTable(6.4, 1.8, 0xf0dcc0), 21, 22)
for (let i = 0; i < 4; i++) {
  const x = 18.9 + i * 1.4
  put(M.makeChair(0x4fb3a8), x, 20.35, 0)
  put(M.makeChair(0x4fb3a8), x, 23.65, Math.PI)
}
put(M.makeChair(0x3f9a90), 17.6, 22, Math.PI / 2); put(M.makeChair(0x3f9a90), 24.4, 22, -Math.PI / 2)
// masa üstü: dizüstü, sürahi, kalem
for (const [x, z, ry] of [[19.3, 21.35, Math.PI], [22.1, 22.65, 0], [20.7, 22.65, 0], [23.0, 21.35, Math.PI]]) {
  const lap = new THREE.Group()
  lap.add(M.box(0.5, 0.025, 0.34, 0xc9cfdd, { y: 0.81 }))
  const scr = M.box(0.5, 0.34, 0.025, 0x2c3140, { y: 0.83, z: -0.16 }); scr.rotation.x = -0.2
  lap.add(scr)
  put(lap, x, z, ry)
}
put(M.cyl(0.09, 0.09, 0.3, 0x9fd8ff, { seg: 8, o: { transparent: true, opacity: 0.8 } }), 21, 22, 0, 0.81)
put(M.makeBoard(5.2, 1.7, 'slides'), 21, 27.55, Math.PI)
put(M.makePlant(1.2, 0), 17.0, 17.2); put(M.makePlant(1.2, 2), 25.0, 17.2)
put(M.makeLamp(), 17.0, 26.8)

// yönetici odası
put(M.makePlant(1.3, 1), 31.1, 17.2); put(M.makePlant(1.3, 0), 31.1, 27.0)
put(M.makeSofa(1.8, 0xe99a8a), 26.9, 22.6, Math.PI / 2)
put(M.makeRug(3.0, 3.6, 0xffd0c5), 29.6, 22.4)
put(M.makeBookcase(1.8, 1.9, 20), 29.0, 27.65, Math.PI)
put(M.makeLamp(), 26.8, 17.4)

// mutfak
put(M.makeCounter(2.2), 33.7, 16.6, 0)
put(M.makeCounter(2.4), 38.6, 16.6, 0)
put(M.makeCoffee(), 39.0, 16.6)
put(M.makeMicrowave(), 37.8, 16.6)
put(M.makeFridge(), 32.9, 21.1, Math.PI)
put(M.makeVending(), 39.3, 19.9, -Math.PI / 2)
put(M.makeTable(1.6, 1.0, 0xfff0c0), 35.6, 19.2)
put(M.makeStool(), 34.2, 19.2); put(M.makeStool(), 37.0, 19.2)
put(M.makePlant(0.9, 2), 39.2, 21.3)

// tuvaletler: batı duvarında klozetler, doğu duvarında lavabolar
for (const base of [32, 36]) {
  put(M.makeToilet(), base + 0.8, 24.2, Math.PI / 2)
  put(M.makeToilet(), base + 0.8, 26.2, Math.PI / 2)
  scene.add(M.box(1.4, 1.2, 0.05, 0xbcd7e6, { x: base + 0.75, y: 0.15, z: 25.2 }))
  put(M.makeSink(), base + 3.4, 24.2, -Math.PI / 2)
  put(M.makeSink(), base + 3.4, 26.0, -Math.PI / 2)
}

// teras (sigara alanı)
{
  const T = TERRACE
  scene.add(M.box(T.w + 0.4, 0.6, T.d + 0.4, 0xc9d3e3, { x: T.x + T.w / 2, z: T.z + T.d / 2, y: -0.62, r: 0.15 }))
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(T.w, T.d), M.floorMaterial('wood', 0xcfa97b, T.w, T.d))
  deck.rotation.x = -Math.PI / 2
  deck.position.set(T.x + T.w / 2, 0.01, T.z + T.d / 2)
  deck.receiveShadow = true
  scene.add(deck)
  scene.add(M.box(T.w, 0.12, T.d, 0xb88f63, { x: T.x + T.w / 2, z: T.z + T.d / 2, y: -0.12, r: 0.02, shadow: false }))
  // korkuluk
  const rail = (w, d, x, z) => { scene.add(M.box(w, 0.07, d, 0xe9edf5, { x, z, y: 0.85, r: 0.02 })) }
  rail(T.w, 0.08, T.x + T.w / 2, T.z + 0.05); rail(T.w, 0.08, T.x + T.w / 2, T.z + T.d - 0.05)
  rail(0.08, T.d, T.x + T.w - 0.05, T.z + T.d / 2)
  for (let i = 0; i <= 6; i++) {
    for (const z of [T.z + 0.05, T.z + T.d - 0.05]) scene.add(M.box(0.06, 0.9, 0.06, 0xc3ccdc, { x: T.x + i, z, y: 0, r: 0.01 }))
  }
  for (let i = 0; i <= 6; i++) scene.add(M.box(0.06, 0.9, 0.06, 0xc3ccdc, { x: T.x + T.w - 0.05, z: T.z + i, y: 0, r: 0.01 }))
  // kül tablası, bank, bitki, tabela
  put(M.makeAshtray(), T.ashtray[0], T.ashtray[1])
  put(M.makeBench(2.2), 43.6, 11.9, 0)
  put(M.makeBench(2.2), 43.6, 16.1, Math.PI)
  put(M.makePlant(1.2, 1), 45.2, 11.8)
  put(M.makePlant(1.0, 0), 45.2, 16.2)
  const lab = M.makeRoomLabel('Sigara Alanı')
  lab.scale.setScalar(0.62)
  lab.position.set(T.x + 2.0, 0.07, T.z + 1.6)
  scene.add(lab)
}

// koridor
put(M.makeRug(3, 1.6, 0xe9b44c), 3.0, 14.0)
put(M.makeWaterCooler(), 12.0, 12.6)
put(M.makeBench(2.2), 16.5, 15.5, Math.PI)
put(M.makeBench(2.2), 29.5, 12.6)
put(M.makeExtinguisher(), 23.6, 12.5)
put(M.makePrinter(), 36.0, 12.6)
put(M.makePlant(1.0, 1), 10.0, 15.5); put(M.makePlant(1.0, 0), 20.0, 12.7); put(M.makePlant(1.0, 2), 39.0, 15.5)
{
  const l = M.makeRoomLabel('Giriş')
  l.scale.setScalar(0.6)
  l.position.set(1.6, 0.06, 15.0)
  scene.add(l)
}

// ---------- Statik geometriyi birleştir (çizim çağrılarını azaltır) ----------
env.registerGlow(scene)
const mergeInfo = env.mergeStatic(scene)

// ---------- Robotlar ----------
const robots = new Map()
const ROBOT_SCALE = 1
for (const a of AGENTS) {
  const [x, z] = DESKS[a.room][a.desk]
  const r = new URLSearchParams(location.search).get('style') === 'robot' ? M.makeRobot(a) : makeHuman(a)
  r.position.set(x, 0, z - 1.0)
  r.scale.setScalar(ROBOT_SCALE)
  scene.add(r)
  robots.set(a.id, r)
  r.userData.base = r.position.clone()
}

const life = createLife({ scene, robots, chairs, onChange: id => { if (id === selectedId) renderCard() } })

// ---------- Durum ----------
const STATUS = {
  idle: { eye: 0x9dffd0, label: 'Boşta' },
  working: { eye: 0xffb347, label: 'Çalışıyor' },
  done: { eye: 0x7cc4ff, label: 'Bitti' },
}
export function setStatus(id, status) {
  const r = robots.get(id)
  if (!r) return
  r.userData.status = status
  const c = STATUS[status].eye
  r.userData.eyes.forEach(e => { if (!e.userData.keepColor) e.material.color.setHex(c) }) // insanların gözleri durumla boyanmaz (gösterge: baştaki elmas)
  r.userData.ball.material.color.setHex(c)
  r.userData.ball.material.emissive.setHex(c)
  life.notifyStatus(id, status)
  if (selectedId === id) renderCard()
}

// ---------- Seçim ve panel ----------
let selectedId = null
const byId = Object.fromEntries(AGENTS.map(a => [a.id, a]))
const $ = id => document.getElementById(id)

function renderCard() {
  const card = $('card')
  if (!selectedId) { card.classList.add('empty'); return }
  if (form.dataset.for !== selectedId) { form.hidden = true; form.dataset.for = selectedId }
  card.classList.remove('empty')
  const a = byId[selectedId]
  const st = robots.get(selectedId).userData.status
  $('c-name').textContent = a.name
  $('c-role').textContent = `${a.icon} ${a.role}`
  $('c-room').textContent = roomById[a.room].name
  $('c-dot').style.background = '#' + new THREE.Color(STATUS[st].eye).getHexString()
  const away = life.describe(selectedId)
  $('c-status').textContent = away || STATUS[st].label
  $('c-avatar').style.background = '#' + new THREE.Color(a.color).getHexString()
  document.querySelectorAll('#list li').forEach(li => li.classList.toggle('on', li.dataset.id === selectedId))
}

let goalTarget = null
let goalDist = null
export function select(id) {
  if (selectedId) robots.get(selectedId).userData.ring.visible = false
  selectedId = id
  if (id) {
    const r = robots.get(id)
    r.userData.ring.visible = true
    goalTarget = new THREE.Vector3(r.position.x, 1.0, r.position.z + 0.6)
    goalDist = 17
  }
  renderCard()
  tasks?.render()
}
export function home() {
  if (selectedId) robots.get(selectedId).userData.ring.visible = false
  selectedId = null
  goalTarget = HOME_TARGET.clone()
  goalDist = HOME_DIST
  renderCard()
  tasks?.render()
}
$('home').addEventListener('click', home)
{ // ışık modu: Oto → Gündüz → Gece
  const b = $('light'), order = ['auto', 'day', 'night'], label = { auto: '🌓 Oto', day: '☀ Gündüz', night: '☾ Gece' }
  const show = () => { b.textContent = label[env.getMode()] }
  b.addEventListener('click', () => { env.setMode(order[(order.indexOf(env.getMode()) + 1) % 3]); show() })
  show()
  const q = $('quality')
  q.innerHTML = ''
  for (const [k, v] of Object.entries(QUALITY)) { const o = document.createElement('option'); o.value = k; o.textContent = `Kalite: ${v.name}`; q.append(o) }
  q.value = env.quality
  q.addEventListener('change', () => { try { localStorage.setItem('ao-quality', q.value) } catch {} ; const u = new URL(location.href); u.searchParams.delete('q'); location.href = u })
}

// ad / rol düzenleme
const form = $('c-form')
$('c-edit').addEventListener('click', () => {
  if (!selectedId) return
  const a = byId[selectedId]
  $('f-name').value = a.name
  $('f-role').value = a.role
  form.hidden = false
  $('f-name').focus()
  $('f-name').select()
})
$('f-cancel').addEventListener('click', () => { form.hidden = true })
form.addEventListener('submit', async e => {
  e.preventDefault()
  const name = $('f-name').value.trim(), role = $('f-role').value.trim()
  if (!name || !selectedId) return
  const id = selectedId
  const patch = { name }
  if (role && role !== byId[id].role) patch.role = role // değişmemiş rolü kaydetme (varsayılan değişirse eski rol kalmasın)
  const saved = await saveAgent(id, patch)
  if (!saved.ok) { alert('Kaydedilemedi: ' + saved.error); return }
  const a = byId[id]
  M.setNameLabel(robots.get(id).userData.label, a.name, a.role, a.color)
  const li = document.querySelector(`#list li[data-id="${id}"]`)
  if (li) { li.querySelector('b').textContent = a.name; li.querySelector('i').textContent = a.role }
  form.hidden = true
  renderCard()
})

// liste
{
  const ul = $('list')
  for (const r of ROOMS) {
    const mem = AGENTS.filter(a => a.room === r.id)
    if (!mem.length) continue
    const h = document.createElement('li')
    h.className = 'grp'
    h.textContent = `${r.name} · ${mem.length}`
    ul.appendChild(h)
    for (const a of mem) {
      const li = document.createElement('li')
      li.dataset.id = a.id
      const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = '#' + new THREE.Color(a.color).getHexString()
      const nm = document.createElement('b'); nm.textContent = a.name
      const rl = document.createElement('i'); rl.textContent = a.role
      li.append(sw, nm, rl)
      li.addEventListener('click', () => select(a.id))
      ul.appendChild(li)
    }
  }
}

// ---------- Görev paneli + konuşma balonu ----------
const bubbles = new Map()
function showBubble(id, text) {
  const r = robots.get(id)
  if (!r) return
  const old = bubbles.get(id)
  if (old) { r.remove(old.sprite); old.sprite.material.map.dispose(); old.sprite.material.dispose() }
  const sprite = M.makeBubble(text)
  sprite.position.set(0, 3.9, 0)
  r.add(sprite)
  bubbles.set(id, { sprite, until: performance.now() + 15000 })
}
function markAttention(id, on) { document.querySelector(`#list li[data-id="${id}"]`)?.classList.toggle('attn', on) }
let tasks = null
tasks = createTasks({ $, byId, getSelected: () => selectedId, setStatus, showBubble, markAttention })

// tıklama / hover
const ray = new THREE.Raycaster()
const pt = new THREE.Vector2()
const pickables = []
robots.forEach(r => r.traverse(o => { if (o.isMesh && o !== r.userData.ring) pickables.push(o) }))
function pick(ev) {
  const rc = canvas.getBoundingClientRect()
  pt.set(((ev.clientX - rc.left) / rc.width) * 2 - 1, -((ev.clientY - rc.top) / rc.height) * 2 + 1)
  ray.setFromCamera(pt, camera)
  const hit = ray.intersectObjects(pickables, false)[0]
  return hit ? hit.object.userData.agentId : null
}
// etiket sprite'ı da tıklanabilir olsun
const labelSprites = [...robots.values()].map(r => r.userData.label)
function pickLabel(ev) {
  const rc = canvas.getBoundingClientRect()
  pt.set(((ev.clientX - rc.left) / rc.width) * 2 - 1, -((ev.clientY - rc.top) / rc.height) * 2 + 1)
  ray.setFromCamera(pt, camera)
  const hit = ray.intersectObjects(labelSprites, false)[0]
  return hit ? [...robots.values()].find(r => r.userData.label === hit.object).userData.agentId : null
}
let down = null
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY] })
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return
  const id = pickLabel(e) || pick(e)
  if (id) select(id)
})
let hoverId = null
canvas.addEventListener('pointermove', e => {
  hoverId = pickLabel(e) || pick(e)
  canvas.style.cursor = hoverId ? 'pointer' : 'grab'
})

// ---------- Döngü ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight
  renderer.setSize(w, h, false)
  env.resize(w, h)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()

const timer = new THREE.Timer()
let lastSel = null
let clockAcc = 0
const tmp = new THREE.Vector3()
function frame() {
  timer.update()
  const t = timer.getElapsed()
  const dt = Math.min(timer.getDelta(), 0.1)

  if (goalTarget) {
    controls.target.lerp(goalTarget, 0.07)
    tmp.copy(camera.position).sub(controls.target)
    const len = tmp.length()
    tmp.setLength(len + (goalDist - len) * 0.07)
    camera.position.copy(controls.target).add(tmp)
    if (controls.target.distanceTo(goalTarget) < 0.02 && Math.abs(len - goalDist) < 0.05) goalTarget = null
  }
  controls.update()

  life.update(t, dt)
  for (const [id, b] of bubbles) if (performance.now() > b.until) { robots.get(id).remove(b.sprite); b.sprite.material.map.dispose(); b.sprite.material.dispose(); bubbles.delete(id) }
  if (selectedId) {
    const p = life.position(selectedId)
    if (p && life.isAway(selectedId)) {
      if (lastSel) { tmp.copy(p).sub(lastSel); tmp.y = 0; controls.target.add(tmp); camera.position.add(tmp) }
      lastSel = (lastSel ?? new THREE.Vector3()).copy(p)
    } else lastSel = null
  } else lastSel = null
  clockAcc += dt
  if (clockAcc > 0.4) {
    clockAcc = 0
    const h = Math.floor(life.clock.h), m = Math.floor((life.clock.h - h) * 60)
    $('clock-t').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    $('clock-p').textContent = life.phase()
    document.body.classList.toggle('lunch', life.isLunch())
    if (selectedId) renderCard()
  }

  robots.forEach((r, id) => {
    const u = r.userData
    const working = u.status === 'working'
    const s = Math.sin(t * 2 + u.phase)
    u.head.rotation.y = Math.sin(t * 0.7 + u.phase) * 0.25
    u.head.rotation.z = Math.sin(t * 1.3 + u.phase) * 0.04
    u.ball.scale.setScalar(1 + (working ? 0.5 + 0.5 * Math.sin(t * 8) : 0.15 * s))
    // göz kırpma
    const blink = t > u.blinkAt && t < u.blinkAt + 0.12
    u.eyes.forEach(e => (e.scale.y = blink ? 0.1 : 1))
    if (t > u.blinkAt + 0.12) u.blinkAt = t + 2 + Math.random() * 4
    // etiket
    const hot = id === selectedId || id === hoverId
    const k = hot ? 1.18 : 1
    u.label.scale.x += (2.5 * k - u.label.scale.x) * 0.2
    u.label.scale.y += (0.875 * k - u.label.scale.y) * 0.2
    if (u.ring.visible) {
      u.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.08)
      u.ring.rotation.z = t
    }
  })

  env.update(life.clock.h)
  env.render()
  requestAnimationFrame(frame)
}
frame()

// demo: ?demo=1 rastgele durumlar gösterir
{ const t0 = parseFloat(new URLSearchParams(location.search).get('t')); if (t0) life.setHour(t0) } // ?t=19.5: ofis saati (ışık testi)
if (new URLSearchParams(location.search).has('demo')) {
  const ids = AGENTS.map(a => a.id)
  ids.forEach((id, i) => setStatus(id, i % 5 === 0 ? 'working' : i % 7 === 0 ? 'done' : 'idle'))
}
window.__office = { select, home, setStatus, robots, camera, controls, AGENTS, life, env, renderer, scene, mergeInfo }
document.body.dataset.ready = '1'
