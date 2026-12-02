// Ofiste gezme: birinci şahıs kamera. WASD/oklar yürür, Shift koşar, fare (tıkla → kilitle) ya da ←/→ ile bakılır, E/tık ajanla konuşur (kartı açar).
// Dokunmatik: sol yarıda sanal joystick, sağ yarıda sürükleyerek bak. Çarpışma: collision.js (duvarlar, mobilya, masalar).
import * as THREE from 'three'
import { obstacleRects, moveCircle } from './collision.js'
import { FLOOR, ENTRANCE } from './layout.js'

const EYE = 1.65, RADIUS = 0.3, WALK = 3.0, RUN = 5.6
const BOUNDS = { x0: -60, x1: FLOOR.w + 60, z0: -45, z1: FLOOR.d + 45 }

export function createWalk({ camera, canvas, controls, robots, pickables, onTalk, onChange, nameOf }) {
  const rects = obstacleRects()
  const pos = new THREE.Vector3(ENTRANCE.x, EYE, FLOOR.d + 6)
  let yaw = 0, pitch = 0, active = false
  const keys = new Set()
  const saved = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 32, near: 0.5, target: new THREE.Vector3() }
  const ray = new THREE.Raycaster(), center = new THREE.Vector2(0, 0)
  let lookAt = null // bakılan ajan kimliği
  const joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 }

  const hud = document.getElementById('walk-hud'), hint = document.getElementById('walk-hint'), stick = document.getElementById('walk-stick'), knob = document.getElementById('walk-knob')

  function applyCamera() {
    camera.position.copy(pos)
    camera.rotation.order = 'YXZ'
    camera.rotation.set(pitch, yaw, 0)
    camera.updateMatrixWorld()
  }
  function enter(x = ENTRANCE.x, z = FLOOR.d + 6, yw = 0) {
    if (active) return
    active = true
    saved.pos.copy(camera.position); saved.quat.copy(camera.quaternion); saved.fov = camera.fov; saved.near = camera.near; saved.target.copy(controls.target)
    controls.enabled = false
    camera.fov = 70; camera.near = 0.1; camera.updateProjectionMatrix()
    pos.set(x, EYE, z); yaw = yw; pitch = 0
    applyCamera()
    document.body.classList.add('walking')
    hud.hidden = false
    onChange?.(true)
  }
  function exit() {
    if (!active) return
    active = false
    keys.clear(); joy.id = look.id = null
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    camera.fov = saved.fov; camera.near = saved.near; camera.updateProjectionMatrix()
    camera.position.copy(saved.pos); camera.quaternion.copy(saved.quat)
    controls.target.copy(saved.target); controls.enabled = true; controls.update()
    document.body.classList.remove('walking')
    hud.hidden = true
    robots.forEach(r => { r.userData.label.visible = true })
    onChange?.(false)
  }

  // ---- giriş ----
  const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
  window.addEventListener('keydown', e => {
    if (!active || typing()) return
    const k = e.key.toLowerCase()
    if (k === 'escape') { exit(); return }
    if (k === 'e') { if (lookAt) onTalk?.(lookAt); return }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { keys.add(k); e.preventDefault() }
  })
  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
  window.addEventListener('blur', () => keys.clear())
  canvas.addEventListener('click', () => { if (!active) return; if (document.pointerLockElement !== canvas && !('ontouchstart' in window)) canvas.requestPointerLock?.(); else if (lookAt) onTalk?.(lookAt) })
  document.addEventListener('mousemove', e => { if (active && document.pointerLockElement === canvas) { yaw -= e.movementX * 0.0022; pitch = Math.max(-1.2, Math.min(1.2, pitch - e.movementY * 0.0022)) } })
  // dokunmatik
  canvas.addEventListener('touchstart', e => {
    if (!active) return
    for (const t of e.changedTouches) {
      if (t.clientX < canvas.clientWidth / 2 && joy.id === null) { joy.id = t.identifier; joy.ox = t.clientX; joy.oy = t.clientY; joy.x = joy.y = 0; stick.hidden = false; stick.style.left = `${t.clientX - 50}px`; stick.style.top = `${t.clientY - 50}px` }
      else if (look.id === null) { look.id = t.identifier; look.x = t.clientX; look.y = t.clientY }
    }
    e.preventDefault()
  }, { passive: false })
  canvas.addEventListener('touchmove', e => {
    if (!active) return
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) { const dx = t.clientX - joy.ox, dy = t.clientY - joy.oy, m = Math.hypot(dx, dy) || 1, k = Math.min(1, m / 50); joy.x = (dx / m) * k; joy.y = (dy / m) * k; knob.style.transform = `translate(${joy.x * 30}px, ${joy.y * 30}px)` }
      else if (t.identifier === look.id) { yaw -= (t.clientX - look.x) * 0.005; pitch = Math.max(-1.2, Math.min(1.2, pitch - (t.clientY - look.y) * 0.005)); look.x = t.clientX; look.y = t.clientY }
    }
    e.preventDefault()
  }, { passive: false })
  const endTouch = e => { for (const t of e.changedTouches) { if (t.identifier === joy.id) { joy.id = null; joy.x = joy.y = 0; stick.hidden = true; knob.style.transform = '' } if (t.identifier === look.id) look.id = null } }
  canvas.addEventListener('touchend', endTouch); canvas.addEventListener('touchcancel', endTouch)

  // ---- her kare ----
  const dir = new THREE.Vector3()
  function step(dt, input) { // input: { fwd, strafe, run } (test için de kullanılır)
    const sp = (input.run ? RUN : WALK) * dt
    const f = input.fwd, s = input.strafe
    const m = Math.hypot(f, s) || 1
    const cx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) / Math.max(1, m), cz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) / Math.max(1, m)
    moveCircle(pos, cx * sp, cz * sp, RADIUS, rects)
    pos.x = Math.min(BOUNDS.x1, Math.max(BOUNDS.x0, pos.x)); pos.z = Math.min(BOUNDS.z1, Math.max(BOUNDS.z0, pos.z))
  }
  function update(dt) {
    if (!active) return
    const turn = (keys.has('arrowleft') ? 1 : 0) - (keys.has('arrowright') ? 1 : 0)
    yaw += turn * 1.9 * dt
    pitch = Math.max(-1.2, Math.min(1.2, pitch + ((keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0)) * 1.2 * dt))
    const fwd = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0) - joy.y
    const strafe = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + joy.x
    if (fwd || strafe) step(dt, { fwd, strafe, run: keys.has('shift') || Math.hypot(joy.x, joy.y) > 0.9 })
    applyCamera()
    // bakılan ajan + uzak etiketleri gizle
    ray.setFromCamera(center, camera); ray.far = 7
    const hit = ray.intersectObjects(pickables, false)[0]
    lookAt = hit?.object.userData.agentId ?? null
    hint.textContent = lookAt ? `E / tıkla: ${nameOf?.(lookAt) ?? 'ajan'} ile konuş` : ''
    hint.hidden = !lookAt
    robots.forEach(r => { r.userData.label.visible = r.position.distanceTo(pos) < 12 })
  }

  return { enter, exit, update, step, get active() { return active }, pos, get yaw() { return yaw }, set yaw(v) { yaw = v }, get pitch() { return pitch }, set pitch(v) { pitch = v }, applyCamera, rects }
}
