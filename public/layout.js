// Kat planı: TEK veri kaynağı (çizim, yürüme grafiği ve geometri denetimi buradan okur). Birim ≈ metre. x doğuya, z güneye (kameraya).
export const FLOOR = { w: 64, d: 38 }

// kind: zemin dokusu (models.floorMaterial). virtual: açık ofisteki bölüm (duvarsız, yalnızca etiket/renk bandı)
export const ROOMS = [
  { id: 'exec', name: 'Şef Odası', x: 0, z: 0, w: 9, d: 9, floor: 0xb98d62, kind: 'wood' },
  { id: 'meeting', name: 'Toplantı Odası', x: 9, z: 0, w: 13, d: 9, floor: 0xc4a37c, kind: 'wood' },
  { id: 'wc1', name: 'Tuvalet', x: 22, z: 0, w: 5, d: 9, floor: 0xdfe6ec, kind: 'tiles' },
  { id: 'wc2', name: 'Tuvalet', x: 27, z: 0, w: 5, d: 9, floor: 0xdfe6ec, kind: 'tiles' },
  { id: 'kitchen', name: 'Mutfak', x: 32, z: 0, w: 14, d: 9, floor: 0xf0e2bb, kind: 'tiles' },
  { id: 'server', name: 'Sunucu Odası', x: 46, z: 0, w: 18, d: 9, floor: 0x3a3f4a, kind: 'servertile' },
  { id: 'reception', name: 'Resepsiyon', x: 0, z: 14, w: 14, d: 24, floor: 0xc9a37a, kind: 'herring' },
  { id: 'lounge', name: 'Lounge', x: 14, z: 14, w: 22, d: 24, floor: 0xb88a5e, kind: 'wood' },
  { id: 'office', name: 'Açık Ofis', x: 36, z: 14, w: 28, d: 24, floor: 0x8a2f36, kind: 'carpet' },
  { id: 'research', name: 'Araştırma Bölümü', virtual: true, x: 36, z: 14, w: 28, d: 7, accent: 0x4aa8ff },
  { id: 'dev', name: 'Yazılım Bölümü', virtual: true, x: 36, z: 21, w: 28, d: 6, accent: 0x4cc38a },
  { id: 'writing', name: 'Yazı Bölümü', virtual: true, x: 36, z: 27, w: 15, d: 11, accent: 0xffa94d },
  { id: 'review', name: 'Denetim Bölümü', virtual: true, x: 51, z: 27, w: 13, d: 11, accent: 0xb48cf2 },
]
export const CORRIDOR = { x: 0, z: 9, w: 64, d: 5, floor: 0xe6e0d4 }
export const LANE_Z = 11.5 // koridorun ortası (yürüme şeridi)

// Duvarlar: type = outer (tam yükseklik, koyu ahşap) | low (kesit duvarı, kameraya bakan cephe) | glass (alçak taban + cam)
// doors: { at, w } — at: duvar boyunca koordinat (yatay duvarda x, dikey duvarda z)
export const WALLS = [
  { x1: 0, z1: 0, x2: 64, z2: 0, type: 'outer' },
  { x1: 0, z1: 0, x2: 0, z2: 38, type: 'outer', doors: [{ at: 11.5, w: 2.4 }] }, // teras kapısı
  { x1: 0, z1: 38, x2: 64, z2: 38, type: 'low', doors: [{ at: 7, w: 3 }] }, // giriş
  { x1: 64, z1: 0, x2: 64, z2: 38, type: 'low' },
  ...[9, 22, 27, 32, 46].map(x => ({ x1: x, z1: 0, x2: x, z2: 9, type: 'glass' })),
  { x1: 0, z1: 9, x2: 64, z2: 9, type: 'glass', doors: [4.5, 15.5, 24.5, 29.5, 39, 55].map(at => ({ at, w: 2.2 })) },
  { x1: 0, z1: 14, x2: 64, z2: 14, type: 'glass', doors: [{ at: 7, w: 2.4 }, { at: 25, w: 4 }, { at: 50.85, w: 3 }] },
  { x1: 14, z1: 14, x2: 14, z2: 38, type: 'glass', doors: [{ at: 26, w: 3 }] },
  { x1: 36, z1: 14, x2: 36, z2: 38, type: 'glass', doors: [{ at: 26, w: 3 }] },
]

// Masa konumları (ajan masanın kuzeyinde oturur, güneye bakar). Açık ofis: 3 sıra × 8 sütun
export const COL_X = Array.from({ length: 8 }, (_, i) => 40 + 3.1 * i)
export const ROW_Z = [18, 24, 30]
export const DESKS = {
  research: COL_X.map(x => [x, ROW_Z[0]]),
  dev: COL_X.map(x => [x, ROW_Z[1]]),
  writing: COL_X.slice(0, 4).map(x => [x, ROW_Z[2]]),
  review: COL_X.slice(5).map(x => [x, ROW_Z[2]]),
  exec: [[4.5, 4]], // ana agent (Şef odası)
}

// Batı terası (sigara alanı): koridorun batı ucundaki kapıdan çıkılır
export const TERRACE = { x: -7, z: 8.5, w: 7, d: 6, doorZ: 11.5, ashtray: [-3.6, 11.5] }

// Teras korkulukları (yalnızca çarpışma; çizimi building.js yapar): [x1, z1, x2, z2]
export const RAILS = [[-7, 8.5, 0, 8.5], [-7, 14.5, 0, 14.5], [-7, 8.5, -7, 14.5]]

// Mobilya ayak izleri (w × d, ry = 0 iken). Yürüme denetimi (scripts/check-nav.mjs) bunları engel sayar.
export const FOOT = {
  plant: [0.7, 0.7], lamp: [0.4, 0.4], bookcase: [2.0, 0.45], sofa: [2.2, 0.9], table: [1.6, 1.0], coffeetable: [1.2, 0.7],
  rack: [0.9, 0.9], counter: [3, 0.75], fridge: [0.9, 0.8], vending: [1.0, 0.8], pool: [2.9, 1.7], foos: [1.8, 0.9],
  recdesk: [4.5, 1.3], bar: [5, 0.95], stool: [0.5, 0.5], cooler: [0.5, 0.45], printer: [0.9, 0.7], toilet: [0.6, 0.6],
  sink: [0.7, 0.5], ashtray: [0.5, 0.5], partition: [0.1, 1.0], chair: [0.6, 0.6], bench: [2.0, 0.6], panel: [1.4, 0.06], tv: [0, 0], rug: [0, 0], sign: [2.6, 0.2],
}
// [tür, x, z, ry, seçenekler]  (seçenekler: w/d ayak izi ve model parametreleri)
const F = (t, x, z, ry = 0, o = {}) => ({ t, x, z, ry, ...o })
const PI = Math.PI
const wc = x0 => [
  F('toilet', x0 + 0.8, 2.2, PI / 2), F('toilet', x0 + 0.8, 4.6, PI / 2), F('panel', x0 + 0.75, 3.4, 0, { w: 1.4, d: 0.06 }),
  F('sink', x0 + 4.25, 2.2, -PI / 2), F('sink', x0 + 4.25, 4.6, -PI / 2),
]
export const FURN = [
  // Şef odası
  F('bookcase', 2.6, 0.45, 0, { w: 2.2 }), F('plant', 8.3, 0.9), F('plant', 0.8, 8.2, 0, { kind: 1 }), F('sofa', 0.95, 6.3, PI / 2, { w: 1.8 }), F('lamp', 8.3, 8.3), F('tv', 4.5, 0.1, 0, { w: 1.6, y: 1.7 }),
  // toplantı odası
  F('table', 15.5, 4.5, 0, { w: 6.4, d: 1.8 }), F('tv', 15.5, 0.1, 0, { w: 2.4, y: 1.7, kind: 'slides' }), F('plant', 9.9, 0.9, 0, { kind: 2 }), F('plant', 21.1, 0.9), F('lamp', 21.0, 8.0),
  ...[13.1, 14.7, 16.3, 17.9].flatMap(x => [F('chair', x, 3.1, 0), F('chair', x, 5.9, PI)]), F('chair', 11.9, 4.5, PI / 2), F('chair', 19.1, 4.5, -PI / 2),
  // tuvaletler
  ...wc(22), ...wc(27),
  // mutfak
  F('counter', 35.0, 0.65, 0, { w: 3.2 }), F('counter', 42.6, 0.65, 0, { w: 4.4 }), F('fridge', 32.85, 1.0), F('microwave', 41.8, 0.65), F('coffee', 43.9, 0.65),
  F('vending', 45.3, 3.4, -PI / 2), F('table', 36.5, 5.0), F('stool', 35.0, 5.0), F('stool', 38.0, 5.0), F('plant', 45.3, 8.2, 0, { kind: 2 }),
  // sunucu odası
  ...Array.from({ length: 12 }, (_, i) => F('rack', 47.4 + i * 1.3, 0.6, 0, { seed: i })), F('plant', 63.2, 8.2, 0, { kind: 1 }),
  // resepsiyon
  F('recdesk', 7, 30, 0, { w: 4.5 }), F('sign', 7, 28.3, 0), F('sofa', 1.5, 22.5, PI / 2, { w: 2.2 }), F('sofa', 12.5, 34.5, -PI / 2, { w: 2.2 }), F('coffeetable', 10.4, 34.5, PI / 2),
  F('plant', 1.0, 15.2), F('plant', 13.0, 15.2, 0, { kind: 2 }), F('plant', 1.0, 36.8, 0, { kind: 1 }), F('plant', 13.0, 36.8), F('lamp', 12.8, 22.5), F('rug', 7, 36.4, 0, { w: 3, d: 1.6, color: 0x2c313f }), F('rug', 7, 20.5, 0, { w: 6, d: 4, color: 0xd8c3a5 }),
  // lounge
  F('pool', 20.5, 22.0), F('pool', 28.5, 22.0), F('foos', 30.2, 32.5), F('sofa', 19.0, 36.6, PI, { w: 2.4 }), F('sofa', 15.6, 31.6, PI / 2, { w: 2.0 }), F('coffeetable', 19.0, 31.8),
  F('rug', 19.0, 33.8, 0, { w: 6, d: 4.5, color: 0x2f4a5e }), F('bar', 33.0, 16.2, 0, { w: 5 }), F('stool', 31.2, 17.8), F('stool', 33.0, 17.8), F('stool', 34.8, 17.8),
  F('plant', 14.9, 15.2), F('plant', 35.1, 15.2, 0, { kind: 1 }), F('plant', 15, 37, 0, { kind: 2 }), F('plant', 35, 37), F('lamp', 35.3, 29), F('lamp', 14.8, 28.6),
  // açık ofis: masaların yan bölmeleri
  ...Object.values(DESKS).flatMap(list => list.filter(([, z]) => z > 14).flatMap(([x, z]) => [F('partition', x - 1.15, z, 0, { len: 1.0 }), F('partition', x + 1.15, z, 0, { len: 1.0 })])),
  F('cooler', 63.2, 19), F('cooler', 37.2, 36.8), F('printer', 62.6, 36.9, PI), F('plant', 63.2, 15.0), F('plant', 63.2, 37.0, 0, { kind: 2 }), F('plant', 36.8, 37.2, 0, { kind: 1 }), F('tv', 63.9, 27.5, -PI / 2, { w: 2.4, y: 1.8, kind: 'chart' }),
  // teras
  F('ashtray', -3.6, 11.5), F('bench', -5.4, 9.3, 0, { w: 2.0 }), F('bench', -5.4, 13.7, PI, { w: 2.0 }), F('plant', -6.3, 9.3), F('plant', -6.3, 13.7, 0, { kind: 1 }),
  // koridor
  F('cooler', 12, 13.3), F('bench', 20, 13.5, 0), F('bench', 45, 13.5, 0), F('plant', 33, 13.4, 0, { kind: 1 }), F('plant', 2.2, 13.4),
]
