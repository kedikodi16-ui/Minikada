// Ofis hayatı: robotlar arada tuvalete, sigaraya, kahveye ve öğle yemeğine çıkar.
import * as THREE from 'three'
import { route, nodes, SPOTS, seatYaw } from './nav.js'
import { AGENTS } from './agents.js'

const PI = Math.PI
const WALK = 1.8 // birim/sn
const SIM_MIN_PER_SEC = 2 // 1 gerçek saniye = 2 ofis dakikası → 1 ofis saati = 30 sn
const DAY_START = 8, DAY_END = 21 // gün doğumundan geceye: ışık döngüsü (env.js) bu saate bağlıdır
const LUNCH_FROM = 12, LUNCH_TO = 15
const rand = (a, b) => a + Math.random() * (b - a)
const pick = arr => arr[Math.floor(Math.random() * arr.length)]
const angDiff = (a, b) => { let d = (b - a) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d }
const ease = (cur, tgt, dt, k) => cur + (tgt - cur) * (1 - Math.exp(-dt * k))

const LABEL = { wc: 'Tuvalette', smoke: 'Sigara molasında', coffee: 'Kahve molasında', lunch: 'Öğle arasında', game: 'Lounge\'da oyun molasında' }

function puffTexture() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const c = cv.getContext('2d')
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 30)
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g; c.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(cv)
}

export function createLife({ scene, robots, chairs, onChange = () => {} }) {
  // ---------- duman ----------
  const tex = puffTexture()
  const puffs = Array.from({ length: 90 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }))
    s.visible = false
    s.userData = { life: 0, max: 1, vx: 0, vz: 0 }
    scene.add(s)
    return s
  })
  let puffAt = 0
  const tip = new THREE.Vector3()
  function emit(pos, big = false) {
    const p = puffs[puffAt++ % puffs.length]
    p.position.copy(pos)
    p.userData = { life: 0, max: big ? 3.2 : 2.2, vx: rand(-0.06, 0.12), vz: rand(-0.06, 0.06), big }
    p.visible = true
  }

  // ---------- saat ----------
  const clock = { h: 9.4 }
  const isLunch = () => clock.h >= LUNCH_FROM && clock.h < LUNCH_TO
  const phase = () => (clock.h < LUNCH_FROM ? 'Sabah mesaisi' : clock.h < LUNCH_TO ? 'Öğle arası' : clock.h < 17.5 ? 'Öğleden sonra' : clock.h < 19.3 ? 'Akşam' : 'Gece')

  // ---------- rezervasyon ----------
  const reserved = new Map() // nokta id -> agent id
  const free = list => list.filter(s => !reserved.has(s.id))

  // ---------- robotlar ----------
  let awayCount = 0
  const lives = new Map()
  AGENTS.forEach((a, i) => {
    const g = robots.get(a.id)
    const seatNode = `seat:${a.id}`
    const [sx, sz] = nodes.get(seatNode)
    lives.set(a.id, {
      id: a.id, g, u: g.userData, seatNode, node: seatNode, x: sx, z: sz,
      state: 'seated', path: [], trip: null, stopIdx: 0, timer: 0, tIn: 0, homing: false, abort: false,
      heading: seatYaw.get(a.id) ?? 0, seatRy: seatYaw.get(a.id) ?? 0, phi: 0, walkAmt: 0, s: 0, sitY: 0, away: null,
      smoker: i % 3 === 0,
      nextBreak: rand(6, 30), ateLunch: false, lunchAt: LUNCH_FROM + rand(0, 1.3),
      pose: { aX: [0.55, 0.55], aY: [0, 0], eX: [0, 0] },
    })
  })

  // ---------- mola planlama ----------
  function plan(kind) {
    if (kind === 'smoke') {
      const s = free(SPOTS.smoke); if (!s.length) return null
      return { kind, stops: [{ spot: pick(s), dur: rand(11, 16), anim: 'smoke' }] }
    }
    if (kind === 'coffee') {
      const s = free(SPOTS.coffee); if (!s.length) return null
      return { kind, stops: [{ spot: pick(s), dur: rand(5, 8), anim: 'drink' }] }
    }
    if (kind === 'game') {
      const s = free(SPOTS.game); if (!s.length) return null
      const spot = pick(s)
      return { kind, stops: [{ spot, dur: rand(10, 18), anim: spot.anim ?? (spot.id.startsWith('p') ? 'cue' : 'rod') }] }
    }
    if (kind === 'lunch') {
      const s = free(SPOTS.lunch); if (!s.length) return null
      return { kind, stops: [{ spot: pick(s), dur: rand(14, 22), anim: 'eat' }] }
    }
    if (kind === 'wc') {
      const rooms = [...SPOTS.wc].sort(() => Math.random() - 0.5)
      for (const r of rooms) {
        const t = free(r.toilets), s = free(r.sinks)
        if (t.length && s.length) return { kind, stops: [{ spot: pick(t), dur: rand(6, 10), anim: 'stand' }, { spot: pick(s), dur: rand(3, 4.5), anim: 'wash' }] }
      }
    }
    return null
  }

  function start(L, trip) {
    L.trip = trip; L.stopIdx = 0; L.homing = false; L.abort = false
    trip.stops.forEach(s => reserved.set(s.spot.id, L.id))
    L.state = 'rising'; L.away = trip.kind; awayCount++
    onChange(L.id)
  }
  function releaseAll(L) {
    if (!L.trip) return
    L.trip.stops.forEach(s => { if (reserved.get(s.spot.id) === L.id) reserved.delete(s.spot.id) })
  }
  function release(L, stop) { if (reserved.get(stop.spot.id) === L.id) reserved.delete(stop.spot.id) }

  function goHome(L) {
    L.homing = true
    L.path = route(L.node, L.seatNode)?.slice(1) ?? []
    L.state = L.s < 0.9 ? 'rising' : 'walking' // tabureden/oturuştan önce ayağa kalk
    L.props = null
  }
  function nextStop(L) {
    const stop = L.trip.stops[L.stopIdx]
    L.path = route(L.node, stop.spot.node)?.slice(1) ?? []
    L.state = L.s < 0.9 ? 'rising' : 'walking'
  }

  function abort(L) {
    if (L.state === 'seated' || L.homing) return
    releaseAll(L)
    if (L.state === 'doing') { L.timer = 0; L.trip.stops = L.trip.stops.slice(0, L.stopIdx + 1); L.stopIdx = L.trip.stops.length - 1 }
    else L.abort = true
  }

  function arrive(L) {
    if (L.homing) { L.state = 'sitting'; return }
    if (L.abort) { goHome(L); return } // iş atandıysa durağa varmadan masaya dön
    const stop = L.trip.stops[L.stopIdx]
    L.state = 'doing'; L.timer = stop.dur; L.tIn = 0
  }

  // ---------- poz ----------
  function setPose(L, dt, t) {
    const u = L.u
    let aX = [0.55, 0.55], aY = [0, 0], eX = [0, 0]
    const walking = L.state === 'walking' || L.state === 'rising' || L.state === 'sitting'
    const sw = Math.sin(L.phi) * L.walkAmt
    if (L.state === 'seated') {
      if (u.status === 'working') { const f = t * 14 + u.phase; aX = [0.55 + Math.sin(f) * 0.1, 0.55 + Math.sin(f + 2) * 0.1] }
    } else if (L.state === 'doing') {
      const anim = L.trip.stops[L.stopIdx].anim
      aX = [1.45, 1.45]; eX = [-0.15, -0.15]
      if (anim === 'wash') { aX = [0.95, 0.95]; eX = [-0.6, -0.6]; const w = Math.sin(L.tIn * 9) * 0.12; aX[0] += w; aX[1] -= w }
      else if (anim === 'cue') { aX = [0.75, 0.45 + Math.sin(L.tIn * 2.2) * 0.12]; eX = [-0.7, -0.15]; aY = [0.35, -0.2] }
      else if (anim === 'rod') { const w = Math.sin(L.tIn * 6) * 0.15; aX = [0.8 + w, 0.8 - w]; eX = [-0.5, -0.5] }
      else if (anim === 'smoke' || anim === 'drink' || anim === 'eat') {
        const cyc = (L.tIn % (anim === 'smoke' ? 4.5 : 3.6)) / (anim === 'smoke' ? 4.5 : 3.6)
        const up = cyc > 0.5 && cyc < 0.8
        aX[1] = up ? 0.5 : 1.0; eX[1] = up ? -2.0 : -0.9; aY[1] = up ? -0.7 : -0.25
        L.up = up
      }
    } else if (walking) {
      aX = [1.45 + 0.5 * sw, 1.45 - 0.5 * sw]; eX = [-0.2, -0.2]
    }
    const k = 10
    for (let i = 0; i < 2; i++) {
      L.pose.aX[i] = ease(L.pose.aX[i], aX[i], dt, k)
      L.pose.aY[i] = ease(L.pose.aY[i], aY[i], dt, k)
      L.pose.eX[i] = ease(L.pose.eX[i], eX[i], dt, k)
      u.arms[i].rotation.x = L.pose.aX[i]
      u.arms[i].rotation.y = i === 1 ? L.pose.aY[i] : -L.pose.aY[i]
      u.elbows[i].rotation.x = L.pose.eX[i]
    }
  }

  function update(t, dt) {
    // saat
    clock.h += (dt * SIM_MIN_PER_SEC) / 60
    if (clock.h >= DAY_END) {
      clock.h = DAY_START
      lives.forEach(L => { L.ateLunch = false; L.lunchAt = LUNCH_FROM + rand(0, 1.3) })
    }

    lives.forEach(L => {
      const u = L.u
      // ---- karar ----
      if (L.state === 'seated') {
        if (u.status !== 'working') {
          if (isLunch() && !L.ateLunch && clock.h >= L.lunchAt && awayCount < 16) {
            const trip = plan('lunch')
            if (trip) { L.ateLunch = true; start(L, trip) } else L.lunchAt += 0.04
          } else if (t >= L.nextBreak && awayCount < 7 && !isLunch()) {
            const r = Math.random()
            const kind = L.smoker && r < 0.4 ? 'smoke' : r < 0.5 ? 'wc' : r < 0.72 ? 'coffee' : r < 0.9 ? 'game' : L.smoker ? 'smoke' : 'wc'
            const trip = plan(kind) ?? plan('wc')
            if (trip) start(L, trip)
            else L.nextBreak = t + 5
          }
        }
      }
      if (u.status === 'working' && L.state !== 'seated') abort(L)

      // ---- durum makinesi ----
      let standTarget = 0
      if (L.state === 'rising') {
        standTarget = 1
        L.s = ease(L.s, 1, dt, 7)
        if (L.s > 0.96) {
          if (L.abort || L.homing) goHome(L)
          else nextStop(L)
        }
      } else if (L.state === 'walking') {
        standTarget = 1
        const tgt = L.path.length ? nodes.get(L.path[0]) : null
        if (!tgt) { if (L.homing) L.state = 'sitting'; else arrive(L) }
        else {
          const dx = tgt[0] - L.x, dz = tgt[1] - L.z
          const d = Math.hypot(dx, dz)
          const step = WALK * dt
          if (d <= step) {
            L.x = tgt[0]; L.z = tgt[1]
            L.node = L.path.shift()
            if (!L.path.length) { if (L.homing) L.state = 'sitting'; else arrive(L) }
            else if (L.abort && !L.homing) goHome(L)
          } else {
            L.x += (dx / d) * step; L.z += (dz / d) * step
            L.heading += angDiff(L.heading, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 9))
          }
          L.phi += dt * 8
        }
      } else if (L.state === 'doing') {
        const stop = L.trip.stops[L.stopIdx]
        standTarget = stop.spot.sit ? 0 : 1
        L.tIn += dt
        L.heading += angDiff(L.heading, stop.spot.face) * (1 - Math.exp(-dt * 6))
        L.timer -= dt
        if (L.timer <= 0) {
          release(L, stop)
          L.stopIdx++
          if (L.stopIdx < L.trip.stops.length && !L.abort) nextStop(L)
          else goHome(L)
        }
      } else if (L.state === 'sitting') {
        // koltuğa dön: son adım koltuğa yerleşir
        const [sx, sz] = nodes.get(L.seatNode)
        L.x = ease(L.x, sx, dt, 12); L.z = ease(L.z, sz, dt, 12)
        L.heading += angDiff(L.heading, L.seatRy) * (1 - Math.exp(-dt * 8))
        standTarget = 0
        L.s = ease(L.s, 0, dt, 7)
        if (L.s < 0.04 && Math.abs(angDiff(L.heading, L.seatRy)) < 0.05) {
          L.s = 0; L.x = sx; L.z = sz; L.heading = L.seatRy
          L.state = 'seated'; L.trip = null; L.away = null; awayCount--
          L.nextBreak = t + rand(25, 70) * (L.smoker ? 0.8 : 1)
          onChange(L.id)
        }
      }
      if (L.state === 'doing') L.s = ease(L.s, standTarget, dt, 7)
      else if (L.state === 'walking') L.s = ease(L.s, 1, dt, 10)
      L.sitY = ease(L.sitY, L.state === 'doing' && L.trip.stops[L.stopIdx].spot.sit ? 0.05 : 0, dt, 8)
      L.walkAmt = ease(L.walkAmt, L.state === 'walking' ? 1 : 0, dt, 8)

      // ---- uygula ----
      const g = L.g
      g.position.set(L.x, 0, L.z)
      g.rotation.y = L.heading
      const s = L.s
      u.rig.position.y = 0.56 * Math.sin(s * PI / 2) + L.sitY - 0.56 * (1 - Math.cos(0.55 * Math.abs(Math.sin(L.phi)) * L.walkAmt)) * s
      const sw = Math.sin(L.phi) * L.walkAmt
      const T = [Math.max(0, sw) * 0.9, Math.max(0, -sw) * 0.9]
      const hipA = [s * PI / 2 - sw * 0.55 * L.walkAmt, s * PI / 2 + sw * 0.55 * L.walkAmt]
      for (let i = 0; i < 2; i++) { u.hips[i].rotation.x = hipA[i]; u.knees[i].rotation.x = T[i] - hipA[i] }
      u.body.position.y = L.walkAmt > 0.05 ? Math.abs(Math.sin(L.phi)) * 0.05 * L.walkAmt : Math.sin(t * 2 + u.phase) * 0.025
      setPose(L, dt, t)

      // sandalye geri çekilir
      const chair = chairs.get(L.id)
      if (chair) {
        const b = chair.userData.base
        L.chairA = ease(L.chairA ?? 0, L.state === 'seated' || (L.state === 'sitting' && L.s < 0.5) ? 0 : 1, dt, 9)
        chair.position.x = b.x - Math.sin(b.ry) * 0.65 * L.chairA
        chair.position.z = b.z - Math.cos(b.ry) * 0.65 * L.chairA
        chair.rotation.y = b.ry + 0.6 * L.chairA
      }

      // el aksesuarları
      const doing = L.state === 'doing'
      const anim = doing ? L.trip.stops[L.stopIdx].anim : null
      u.props.cig.visible = anim === 'smoke'
      u.props.cup.visible = anim === 'drink'
      u.props.food.visible = anim === 'eat'
      if (u.props.cue) u.props.cue.visible = anim === 'cue'
      if (anim === 'smoke') {
        L.puffT = (L.puffT ?? 0) - dt
        if (L.up && L.puffT <= 0) { u.cigTip.getWorldPosition(tip); emit(tip, false); L.puffT = 0.45 }
        if (!L.up && L.wasUp) { u.head.localToWorld(tip.set(0, 0.12, 0.4)); emit(tip, true); emit(tip, true) }
        L.wasUp = L.up
      } else L.wasUp = false
      if (anim === 'eat') u.head.rotation.x = Math.sin(t * 6) * 0.07 * (L.up ? 1 : 0.3)
      else u.head.rotation.x = ease(u.head.rotation.x, 0, dt, 8)
    })

    // duman parçacıkları
    puffs.forEach(p => {
      if (!p.visible) return
      const d = p.userData
      d.life += dt
      const k = d.life / d.max
      if (k >= 1) { p.visible = false; return }
      p.position.y += dt * (d.big ? 0.4 : 0.3)
      p.position.x += d.vx * dt; p.position.z += d.vz * dt
      const sc = (d.big ? 0.35 : 0.2) + k * (d.big ? 0.9 : 0.55)
      p.scale.set(sc, sc, sc)
      p.material.opacity = (1 - k) * (d.big ? 0.55 : 0.4)
    })
  }

  return {
    update, clock, phase, isLunch,
    notifyStatus(id, status) { const L = lives.get(id); if (L && status === 'working' && L.state !== 'seated') abort(L) },
    describe(id) { const L = lives.get(id); return L?.away ? LABEL[L.away] : null },
    isAway(id) { return !!lives.get(id)?.away },
    position(id) { const L = lives.get(id); return L ? new THREE.Vector3(L.x, 0, L.z) : null },
    // test / demo
    force(id, kind) { const L = lives.get(id); if (!L || L.state !== 'seated') return false; const trip = plan(kind); if (!trip) return false; if (kind === 'lunch') L.ateLunch = true; start(L, trip); return true },
    setHour(h) { clock.h = h },
    stats() { const o = { away: awayCount, kinds: {} }; lives.forEach(L => { if (L.away) o.kinds[L.away] = (o.kinds[L.away] || 0) + 1 }); return o },
    lives,
  }
}
