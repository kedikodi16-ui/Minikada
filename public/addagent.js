// Ajan ekleme: ad + rol seç; sunucu rolün bölümünde boş bir masa ayırır (sınır yalnızca boş koltuk sayısıdır).
import { AGENTS } from './agents-data.js'
import { SEATS } from './layout.js'

export function initAddAgent({ $, ROLES }) {
  const modal = $('add-modal')
  const free = () => SEATS.spare.length + Object.entries(SEATS).filter(([k]) => k !== 'spare').reduce((n, [k, l]) => n + l.length - AGENTS.filter(a => a.room === k).length, 0)
  $('add-btn').addEventListener('click', () => {
    const sel = $('add-role'); sel.replaceChildren()
    for (const r of ROLES) { if (r.main) continue; const o = document.createElement('option'); o.value = r.id; o.textContent = `${r.icon} ${r.name}`; sel.append(o) }
    $('add-name').value = ''; $('add-msg').textContent = ''
    $('add-note').textContent = `${AGENTS.length} ajan var, ${free()} boş masa kaldı. Ajan, rolünün bölümünde boş bir masaya oturur.`
    modal.hidden = false; $('add-name').focus()
  })
  const close = () => { modal.hidden = true }
  $('add-close').addEventListener('click', close); $('add-cancel').addEventListener('click', close)
  modal.addEventListener('click', e => { if (e.target === modal) close() })
  $('add-go').addEventListener('click', async () => {
    $('add-msg').textContent = 'Ekleniyor…'
    try {
      const r = await fetch('/api/roster', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: $('add-name').value, roleId: $('add-role').value }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { $('add-msg').textContent = j.error ?? `hata ${r.status}`; return }
      location.href = `/?new=${encodeURIComponent(j.id)}`
    } catch { $('add-msg').textContent = 'Sunucuya ulaşılamadı' }
  })
}
