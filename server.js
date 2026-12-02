import express from 'express'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { AGENTS } from './public/agents-data.js'
import { applyRoster, addRecord, freeDesk, nextId, pickName, pickColor } from './public/roster.js'
import { readOverrides, writeOverrides, sanitize, readRoles, readRoleFileMap, writeRoleFile, sanitizeRole, isRoleId, roleById, readRoster, writeRoster, cleanName } from './lib/store.js'
import { createRunner } from './lib/runner.js'
import { buildId } from './lib/build.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1' // yalnızca bu bilgisayardan erişilir
const hasAgent = id => AGENTS.some(a => a.id === id)
applyRoster(readRoster(), id => roleById(id))
const sim = process.env.AGENT_OFFICE_SIM === '1'
const BUILD = buildId()

// Ajanlar dosya yazıp komut çalıştırabildiği için başka sitelerin bu sunucuya
// istek atmasını (CSRF, WebSocket kaçırma, DNS rebinding) engelle.
const allowedHost = h => { const m = /^(localhost|127\.0\.0\.1|\[::1\])(:(\d+))?$/.exec(h ?? ''); return !!m && Number(m[3] || 80) === port }
const allowedOrigin = o => { if (!o) return true; try { const u = new URL(o); return ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && Number(u.port || 80) === port } catch { return false } }

const app = express()
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (!allowedHost(req.headers.host)) return res.status(403).json({ error: 'host reddedildi' })
  if (req.method !== 'GET' && req.method !== 'HEAD' && !allowedOrigin(req.headers.origin)) return res.status(403).json({ error: 'origin reddedildi' })
  next()
})
app.use(express.json({ limit: '16kb' }))
app.get('/api/ping', (_req, res) => res.json({ ok: true, app: 'agent-office', sim, build: BUILD }))

// Ajan adları/rolleri/yetkileri: varsayılanların üstüne yazılan değişiklikler
app.get('/api/agents', (_req, res) => res.json(readOverrides()))
app.put('/api/agents/:id', (req, res) => {
  if (!hasAgent(req.params.id)) return res.status(404).json({ error: 'bilinmeyen ajan' })
  if (runner.snapshot()[req.params.id]?.state === 'working') return res.status(409).json({ error: 'ajan çalışırken ayar değişmez' })
  const patch = sanitize(req.body)
  if (!Object.keys(patch).length) return res.status(400).json({ error: 'ad, rol veya yetki gerekli' })
  if (patch.roleId && !roleById(patch.roleId)) return res.status(400).json({ error: 'bilinmeyen rol' })
  if (patch.roleId === 'ana-agent' && req.params.id !== 'exec-1') return res.status(400).json({ error: 'Ana Agent rolü yalnızca Şef içindir' })
  const all = readOverrides()
  all[req.params.id] = { ...all[req.params.id], ...patch }
  writeOverrides(all)
  res.json(all[req.params.id])
})
app.delete('/api/agents/:id', (req, res) => {
  const all = readOverrides()
  delete all[req.params.id]
  writeOverrides(all)
  res.json({ ok: true })
})

// Ajan listesi: ekle / sil (sınır yalnızca boş koltuk sayısı)
app.get('/api/roster', (_req, res) => res.json(readRoster()))
app.post('/api/roster', (req, res) => {
  const role = roleById(req.body?.roleId)
  if (!role || role.main || !['research', 'dev', 'writing', 'review'].includes(role.zone)) return res.status(400).json({ error: 'geçerli bir rol seçin' })
  const room = role.zone, desk = freeDesk(room)
  if (desk === null) return res.status(409).json({ error: 'ofiste boş masa kalmadı' })
  const rec = { id: nextId(room), name: cleanName(req.body?.name) || pickName(), roleId: role.id, room, desk, color: pickColor(room) }
  if (!addRecord(rec, role)) return res.status(409).json({ error: 'koltuk ayrılamadı' })
  const r = readRoster(); r.added.push(rec); writeRoster(r)
  res.json(rec)
})
app.delete('/api/roster/:id', (req, res) => {
  const a = AGENTS.find(x => x.id === req.params.id)
  if (!a) return res.status(404).json({ error: 'bilinmeyen ajan' })
  if (a.main) return res.status(400).json({ error: 'Ana agent (Şef) silinemez' })
  if (runner.snapshot()[a.id]?.state === 'working') return res.status(409).json({ error: 'ajan çalışırken silinemez' })
  AGENTS.splice(AGENTS.indexOf(a), 1)
  const r = readRoster()
  if (a.added) r.added = r.added.filter(x => x.id !== a.id); else r.removed = [...new Set([...r.removed, a.id])]
  writeRoster(r)
  const o = readOverrides(); if (o[a.id]) { delete o[a.id]; writeOverrides(o) }
  res.json({ ok: true })
})

// Roller: ajanların rol seçeneği ve rolün talimatı
const roleUse = id => AGENTS.filter(a => (readOverrides()[a.id]?.roleId ?? a.roleId) === id).length
app.get('/api/roles', (_req, res) => res.json(readRoles().map(r => ({ ...r, agents: roleUse(r.id) }))))
app.put('/api/roles/:id', (req, res) => {
  const id = req.params.id
  if (!isRoleId(id)) return res.status(400).json({ error: 'geçersiz rol kimliği' })
  const patch = sanitizeRole(req.body)
  const exists = roleById(id)
  if (!exists && !patch.name) return res.status(400).json({ error: 'yeni rol için ad gerekli' })
  if (exists?.main) delete patch.zone
  const file = readRoleFileMap()
  file[id] = { ...file[id], ...patch }
  writeRoleFile(file)
  res.json(roleById(id))
})
app.delete('/api/roles/:id', (req, res) => {
  const id = req.params.id
  const r = roleById(id)
  if (!r) return res.status(404).json({ error: 'rol yok' })
  if (!r.builtin && roleUse(id)) return res.status(409).json({ error: `${roleUse(id)} ajan bu rolü kullanıyor; önce onların rolünü değiştirin` })
  const file = readRoleFileMap()
  delete file[id]
  writeRoleFile(file) // varsayılan rolde: değişiklikler sıfırlanır; özel rolde: silinir
  res.json({ ok: true })
})

app.use('/vendor/three', express.static(path.join(here, 'node_modules/three')))
app.use(express.static(path.join(here, 'public')))
app.use((err, _req, res, _next) => res.status(err.status || 400).json({ error: err.type === 'entity.too.large' ? 'gövde çok büyük' : 'geçersiz istek' })) // yığın izi sızdırma

const server = http.createServer(app)
const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 })
const broadcast = msg => { const data = JSON.stringify(msg); for (const c of wss.clients) if (c.readyState === 1) c.send(data) }
const runner = createRunner({ broadcast, sim })

server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/ws' || !allowedHost(req.headers.host) || !allowedOrigin(req.headers.origin) || !req.headers.origin) { socket.destroy(); return }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws))
})

wss.on('connection', ws => {
  ws.on('error', () => {}) // bozuk/çok büyük çerçeve sunucuyu düşürmesin
  ws.send(JSON.stringify({ type: 'hello', mode: sim ? 'sim' : 'real', agents: runner.snapshot() }))
  ws.on('message', async raw => {
    let m
    try { m = JSON.parse(String(raw)) } catch { return }
    if (!m || typeof m !== 'object' || !hasAgent(m.agentId)) return
    const reply = o => ws.readyState === 1 && ws.send(JSON.stringify({ ...o, agentId: m.agentId }))
    if (m.type === 'task') { const r = await runner.start(m.agentId, m.text); if (r.error) reply({ type: 'error', text: r.error }) }
    else if (m.type === 'cancel') runner.cancel(m.agentId)
    else if (m.type === 'permission-reply' && typeof m.reqId === 'string') runner.answer(m.agentId, m.reqId, m.allow === true)
  })
})

// Kapanırken çalışan ajanları iptal et: yoksa Claude CLI süreçleri (~250 MB) ve çalıştırdıkları komutlar yetim kalır
let closing = false
function shutdown(sig) {
  if (closing) process.exit(1) // ikinci sinyal: hemen çık
  closing = true
  const n = runner.cancelAll()
  if (n) console.log(`${sig}: ${n} ajan iptal edildi`)
  server.close()
  for (const c of wss.clients) c.terminate()
  setTimeout(() => process.exit(0), n ? 2000 : 0).unref?.()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

server.listen(port, host, () => console.log(`Agent Ofisi: http://localhost:${port}${sim ? '  (simülasyon modu)' : ''}`))
