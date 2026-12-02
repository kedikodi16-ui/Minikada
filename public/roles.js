// Roller menüsü: rol ekle/düzenle/sil; rolün talimatı o rolü taşıyan her ajanın sistem istemine eklenir (sunucu tarafı).
import { ROLE_ZONES } from './agents-data.js'

const ZONE_LABEL = { research: 'Araştırma bölümü', dev: 'Yazılım bölümü', writing: 'Yazı bölümü', review: 'Denetim bölümü' }
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e[k] = v } kids.forEach(k => k && e.append(k)); return e }
const slug = s => s.toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'rol'

export function initRoles({ $ }) {
  const modal = $('roles-modal')
  let roles = [], cur = null // cur: seçili rol kimliği, null = yeni rol

  async function load() { try { roles = await (await fetch('/api/roles')).json() } catch { roles = [] } }
  function renderList() {
    const ul = $('roles-list'); ul.replaceChildren()
    for (const r of roles) ul.append(el('li', { class: r.id === cur ? 'on' : '', onclick: () => select(r.id) }, el('span', { text: r.icon }), el('b', { text: r.name }), el('i', { text: `${r.agents ?? 0} ajan` })))
    ul.append(el('li', { class: cur === null ? 'on new' : 'new', onclick: () => select(null) }, el('span', { text: '＋' }), el('b', { text: 'Yeni rol' })))
  }
  function select(id) {
    cur = id
    const r = roles.find(x => x.id === id)
    $('rl-name').value = r?.name ?? ''
    $('rl-icon').value = r?.icon ?? '🧑‍💻'
    $('rl-zone').value = r?.zone ?? 'research'
    $('rl-zone').disabled = !!r?.main
    $('rl-instr').value = r?.instructions ?? ''
    $('rl-del').textContent = r?.builtin ? 'Varsayılana sıfırla' : 'Sil'
    $('rl-del').hidden = !r
    $('rl-msg').textContent = ''
    renderList()
  }
  async function save() {
    const name = $('rl-name').value.trim()
    if (!name) { $('rl-msg').textContent = 'Rol adı gerekli'; return }
    const id = cur ?? `${slug(name)}-${Math.random().toString(36).slice(2, 6)}`
    const body = { name, icon: $('rl-icon').value.trim(), zone: $('rl-zone').value, instructions: $('rl-instr').value }
    const r = await fetch(`/api/roles/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    if (!r.ok) { $('rl-msg').textContent = 'Kaydedilemedi: ' + ((await r.json().catch(() => ({}))).error ?? r.status); return }
    $('rl-msg').textContent = 'Kaydedildi; sayfa yenileniyor…'
    setTimeout(() => location.reload(), 500) // rol adı/ikonu karakterlerde ve listede güncellensin
  }
  async function del() {
    if (cur === null) return
    const r = await fetch(`/api/roles/${encodeURIComponent(cur)}`, { method: 'DELETE' })
    if (!r.ok) { $('rl-msg').textContent = (await r.json().catch(() => ({}))).error ?? 'Silinemedi'; return }
    location.reload()
  }

  const z = $('rl-zone'); z.replaceChildren(...ROLE_ZONES.map(k => el('option', { value: k, text: ZONE_LABEL[k] })))
  $('roles-btn').addEventListener('click', async () => { await load(); modal.hidden = false; select(roles[0]?.id ?? null) })
  $('roles-close').addEventListener('click', () => { modal.hidden = true })
  modal.addEventListener('click', e => { if (e.target === modal) modal.hidden = true })
  $('rl-save').addEventListener('click', save)
  $('rl-del').addEventListener('click', del)
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) modal.hidden = true })
}
