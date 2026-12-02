// Sunucu kodunun parmak izi: çalışan sunucu ile diskteki kod aynı mı? (eski sunucunun yeni kodu bypass etmesini önler)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export function buildId() {
  const h = crypto.createHash('sha1')
  for (const f of ['server.js', 'lib/runner.js', 'lib/store.js', 'lib/claude-local.js', 'lib/build.js', 'public/agents-data.js']) {
    try { h.update(fs.readFileSync(path.join(root, f))) } catch {}
  }
  return h.digest('hex').slice(0, 8)
}
