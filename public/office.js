import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { FLOOR, ROOMS, SEATS, ENTRANCE } from './layout.js'
import { buildBuilding } from './building.js'
import { AGENTS, ROLES, saveAgent } from './agents.js'
import { initRoles } from './roles.js'
import { initAddAgent } from './addagent.js'
import { createWalk } from './walk.js'
import * as M from './models.js'
import { createLife } from './life.js'
import { createTasks } from './tasks.js'
import { createEnv, QUALITY } from './env.js'
import { makeHuman } from './humans.js'

const canvas = document.getElementById('scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })

const scene = new THREE.Scene()

const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400)
const HOME_TARGET = new THREE.Vector3(FLOOR.w / 2 - 3, 0, FLOOR.d / 2 + 3)
const HOME_DIST0 = 118
let HOME_DIST = HOME_DIST0
const HOME_DIR = new THREE.Vector3(10, 50, 50).normalize()
camera.position.copy(HOME_TARGET).addScaledVector(HOME_DIR, HOME_DIST)

const controls = new OrbitControls(camera, canvas)
controls.target.copy(HOME_TARGET)
controls.enableDamping = true
controls.maxPolarAngle = 1.25
controls.minDistance = 8
controls.maxDistance = 190
controls.update()

// ---------- Dış ortam, ışık, gün/gece (env.js) ----------
const env = createEnv({ scene, renderer, camera, FLOOR, ENTRANCE })
env.setInteriorLights([[20, 15], [20, 36], [20, 60], [20, 78], [8, 30], [30, 30], [8, 56], [30, 56], [8, 76]]) // önem sırasıyla: önce bölüm odaları

// ---------- Bina (layout.js verisinden) ----------
const { chairs, roomById } = await buildBuilding({ scene })

// ---------- Statik geometriyi birleştir (çizim çağrılarını azaltır) ----------
env.registerGlow(scene)
const mergeInfo = env.mergeStatic(scene)
for (const c of chairs.values()) env.bakeGroup(c) // sandalye: tek mesh

// ---------- Robotlar ----------
const robots = new Map()
const ROBOT_SCALE = 1
for (const a of AGENTS) {
  const seat = SEATS[a.room][a.desk]
  const r = new URLSearchParams(location.search).get('style') === 'robot' ? M.makeRobot(a) : makeHuman(a)
  r.position.set(seat.x, 0, seat.z)
  r.rotation.y = seat.ry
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
export function select(id, { focus = true } = {}) {
  if (selectedId) robots.get(selectedId).userData.ring.visible = false
  selectedId = id
  if (id) {
    const r = robots.get(id)
    r.userData.ring.visible = true
    if (focus) { goalTarget = new THREE.Vector3(r.position.x, 1.0, r.position.z + 0.6); goalDist = 17 } // gezerken kamera oynamaz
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
  const sel = $('f-role'); sel.replaceChildren()
  for (const r of ROLES) { if (r.id === 'ana-agent' && !a.main) continue; if (a.main && r.id !== 'ana-agent') continue; const o = document.createElement('option'); o.value = r.id; o.textContent = `${r.icon} ${r.name}`; sel.append(o) }
  sel.value = a.roleId; sel.disabled = !!a.main // Şef her zaman Ana Agent
  form.hidden = false
  $('f-name').focus()
  $('f-name').select()
})
$('f-cancel').addEventListener('click', () => { form.hidden = true })
$('f-del').addEventListener('click', async () => {
  if (!selectedId) return
  const a = byId[selectedId]
  if (a.main) { alert('Ana agent (Şef) silinemez'); return }
  if (!confirm(`${a.name} silinsin mi? Masası boşalır.`)) return
  const r = await fetch(`/api/roster/${encodeURIComponent(a.id)}`, { method: 'DELETE' })
  if (!r.ok) { alert('Silinemedi: ' + ((await r.json().catch(() => ({}))).error ?? r.status)); return }
  location.href = '/'
})
form.addEventListener('submit', async e => {
  e.preventDefault()
  const name = $('f-name').value.trim(), roleId = $('f-role').value
  if (!name || !selectedId) return
  const id = selectedId
  const patch = { name }
  if (roleId && roleId !== byId[id].roleId) patch.roleId = roleId
  const saved = await saveAgent(id, patch)
  if (!saved.ok) { alert('Kaydedilemedi: ' + saved.error); return }
  if (patch.roleId) { location.reload(); return } // rol ikonu/etiketi karakterde değişir: sayfayı yenile
  const a = byId[id]
  M.setNameLabel(robots.get(id).userData.label, a.name, a.role, a.color)
  const li = document.querySelector(`#list li[data-id="${id}"]`)
  if (li) { li.querySelector('b').textContent = a.name; li.querySelector('i').textContent = a.role }
  form.hidden = true
  renderCard()
})

initRoles({ $ })
initAddAgent({ $, ROLES })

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

// ---------- Ofiste gezme (birinci şahıs) ----------
const walk = createWalk({ camera, canvas, controls, robots, pickables, nameOf: id => byId[id].name, onTalk: id => select(id, { focus: false }), onChange: on => { $('walk-btn').textContent = on ? '⬅ Gezmeyi bitir' : '🚶 Gez'; if (on) goalTarget = null } })
$('walk-btn').addEventListener('click', () => (walk.active ? walk.exit() : walk.enter()))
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
  { const nd = Math.max(HOME_DIST0, HOME_DIST0 * 1.25 / (w / h)); if (goalDist === HOME_DIST) goalDist = nd; HOME_DIST = nd }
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

  if (goalTarget && !walk.active) {
    controls.target.lerp(goalTarget, 0.07)
    tmp.copy(camera.position).sub(controls.target)
    const len = tmp.length()
    tmp.setLength(len + (goalDist - len) * 0.07)
    camera.position.copy(controls.target).add(tmp)
    if (controls.target.distanceTo(goalTarget) < 0.02 && Math.abs(len - goalDist) < 0.05) goalTarget = null
  }
  if (!walk.active) controls.update()
  walk.update(dt)

  life.update(t, dt)
  for (const [id, b] of bubbles) if (performance.now() > b.until) { robots.get(id).remove(b.sprite); b.sprite.material.map.dispose(); b.sprite.material.dispose(); bubbles.delete(id) }
  if (selectedId) {
    const p = life.position(selectedId)
    if (p && life.isAway(selectedId)) {
      if (lastSel && !walk.active) { tmp.copy(p).sub(lastSel); tmp.y = 0; controls.target.add(tmp); camera.position.add(tmp) }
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
window.__office = { select, home, walk, setStatus, robots, camera, controls, AGENTS, life, env, renderer, scene, mergeInfo }
document.body.dataset.ready = '1'

// Yeni eklenen ajanı seç (/?new=kimlik)
{ const nw = new URLSearchParams(location.search).get('new'); if (nw && robots.has(nw)) setTimeout(() => select(nw), 300) }
