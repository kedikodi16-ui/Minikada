import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AGENTS } from './public/agents-data.js'
import { readOverrides, writeOverrides, sanitize } from './lib/store.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const ids = new Set(AGENTS.map(a => a.id))

app.use(express.json({ limit: '4kb' }))
app.get('/api/ping', (_req, res) => res.json({ ok: true, app: 'agent-office' }))

// Ajan adları/rolleri: varsayılanların üstüne yazılan değişiklikler
app.get('/api/agents', (_req, res) => res.json(readOverrides()))
app.put('/api/agents/:id', (req, res) => {
  if (!ids.has(req.params.id)) return res.status(404).json({ error: 'bilinmeyen ajan' })
  const patch = sanitize(req.body)
  if (!Object.keys(patch).length) return res.status(400).json({ error: 'ad veya rol gerekli' })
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

app.use('/vendor/three', express.static(path.join(here, 'node_modules/three')))
app.use(express.static(path.join(here, 'public')))

const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1' // yalnızca bu bilgisayardan erişilir
app.listen(port, host, () => console.log(`Agent Ofisi: http://localhost:${port}`))
