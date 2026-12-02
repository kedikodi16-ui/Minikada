// 24 agent (1 ana agent + 23 alt agent): isim, rol, renk, oda. Masa sırası layout.js'deki DESKS ile aynıdır.
// ---- roller: ajanlar bir rol seçer; rolün talimatı (ör. "modelci: Blender kullan") o rolü taşıyan her ajanın sistem istemine eklenir ----
export const ROLE_ZONES = ['research', 'dev', 'writing', 'review'] // yeni ajanın oturacağı bölüm
export const DEFAULT_ROLES = [
  { id: 'arastirmaci', name: 'Araştırmacı', icon: '🔍', zone: 'research', instructions: 'Bilgi toplar, kaynakları karşılaştırır ve bulguları kaynak göstererek özetler. Emin olmadığın yerleri açıkça belirt.' },
  { id: 'yazilimci', name: 'Yazılımcı', icon: '💻', zone: 'dev', instructions: 'Kod yazar, hata ayıklar ve değişiklikleri test eder. Küçük, güvenli adımlarla ilerle; ne yaptığını kısaca açıkla.' },
  { id: 'yazar', name: 'Yazar', icon: '✍️', zone: 'writing', instructions: 'Metin, doküman ve özet yazar. Açık, akıcı ve doğru bir dil kullan.' },
  { id: 'denetci', name: 'Denetçi', icon: '🛡️', zone: 'review', instructions: 'Çıktıları denetler; hataları, riskleri ve eksikleri bulup kanıtıyla raporlar.' },
  { id: 'ana-agent', name: 'Ana Agent', icon: '👔', zone: 'exec', main: true, instructions: 'İşi parçalara ayırır, uygun alt agentlara devreder ve sonuçları birleştirir.' },
]
const ROLE_OF_ZONE = { research: 'arastirmaci', dev: 'yazilimci', writing: 'yazar', review: 'denetci', exec: 'ana-agent' }
const R = Object.fromEntries(Object.keys(ROLE_OF_ZONE).map(z => { const r = DEFAULT_ROLES.find(x => x.id === ROLE_OF_ZONE[z]); return [z, [r.name, r.icon, r.id]] }))

const spec = [
  ['research', ['Atlas', 'Mercek', 'Pusula', 'Kâşif', 'Rehber', 'Sonar', 'Radar', 'Fener'], [0x4aa8ff, 0x3b8fe6, 0x5fc0ff, 0x2f7fd0, 0x6fb7f5, 0x3aa0d8, 0x4d9be0, 0x7ac3ff]],
  ['dev', ['Bolt', 'Pixel', 'Byte', 'Nova', 'Kernel', 'Patch', 'Lambda', 'Vektör'], [0x4cc38a, 0x3fb27a, 0x6fd6a0, 0x35a06e, 0x86e0b0, 0x52c79a, 0x3dbb85, 0x69d49c]],
  ['writing', ['Kalem', 'Mürekkep', 'Satır', 'Dize'], [0xffa94d, 0xffb86b, 0xf59a3a, 0xffc07a]],
  ['review', ['Mizan', 'Terazi', 'Hakem'], [0xb48cf2, 0xa075e6, 0xc7a3ff]],
]

export const AGENTS = []
for (const [room, names, colors] of spec) {
  names.forEach((name, i) => AGENTS.push({ id: `${room}-${i + 1}`, name, role: R[room][0], icon: R[room][1], roleId: R[room][2], room, color: colors[i], desk: i }))
}
// Ana agent (orkestratör): görevi alt agentlara dağıtır. Eski Şef + Koordinatör tek robotta birleşti.
AGENTS.push({ id: 'exec-1', name: 'Şef', role: 'Ana Agent', icon: '👔', roleId: 'ana-agent', room: 'exec', color: 0xff6b6b, desk: 0, main: true })
export const MAIN_ID = 'exec-1'

// ---- yetkiler (normal alt agentlardaki gibi: araç başına Kapalı / Sor / İzinli) ----
export const TOOL_LIST = [
  { id: 'Read', label: 'Dosya oku', risk: 'low' },
  { id: 'Grep', label: 'İçerikte ara', risk: 'low' },
  { id: 'Glob', label: 'Dosya bul', risk: 'low' },
  { id: 'WebSearch', label: 'Web araması', risk: 'low' },
  { id: 'WebFetch', label: 'Web sayfası getir', risk: 'low' },
  { id: 'Edit', label: 'Dosya düzenle', risk: 'high' },
  { id: 'Write', label: 'Dosya yaz', risk: 'high' },
  { id: 'Bash', label: 'Komut çalıştır', risk: 'high' },
]
export const TOOL_STATES = ['off', 'ask', 'allow'] // kapalı · riskli işlemlerde sor (Claude Code kuralları) · izinli
// '' = Claude Code'un varsayılanı; 'inherit' = ana agentın modeli (yalnızca ana agent görev devrederken anlamlı)
export const MODELS = ['', 'inherit', 'sonnet', 'opus', 'haiku']
export const MODEL_LABELS = { '': 'Varsayılan', inherit: 'Ana agent ile aynı', sonnet: 'Sonnet', opus: 'Opus', haiku: 'Haiku' }
// İzin modu: manuel = riskli her işlemde siz onaylarsınız; auto = Claude Code'un otomatik modu (model karar verir, emin olamazsa size sorar)
export const PERM_MODES = ['manual', 'auto']

// Varsayılan: yalnızca okuma izinli, düzenleme/komut kapalı; çalışma klasörü boşsa ~/.agent-office/work
export const DEFAULT_PERMS = {
  tools: { Read: 'allow', Grep: 'allow', Glob: 'allow', WebSearch: 'ask', WebFetch: 'ask', Edit: 'off', Write: 'off', Bash: 'off' },
  cwd: '',
  model: '',
  mode: 'manual',
}
export const PRESETS = {
  'Sadece oku': { Read: 'allow', Grep: 'allow', Glob: 'allow', WebSearch: 'ask', WebFetch: 'ask', Edit: 'off', Write: 'off', Bash: 'off' },
  'Oku + yaz (sorarak)': { Read: 'allow', Grep: 'allow', Glob: 'allow', WebSearch: 'allow', WebFetch: 'allow', Edit: 'ask', Write: 'ask', Bash: 'off' },
  'Tam yetki (sorarak)': { Read: 'allow', Grep: 'allow', Glob: 'allow', WebSearch: 'allow', WebFetch: 'allow', Edit: 'ask', Write: 'ask', Bash: 'ask' },
}
