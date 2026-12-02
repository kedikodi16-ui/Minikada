// Kat planı: TEK veri kaynağı (çizim, yürüme/çarpışma ve geometri denetimi buradan okur). Birim ≈ metre. x doğuya, z güneye (kameraya).
// Düzen: kuzeyde 4 bölüm odası → kuzey koridoru → destek odaları (toplantı, düşünce odaları, Şef, sunucu) →
// ortada kuzey–güney "omurga" koridoru (batıda işbirliği alanı + salon, doğuda mutfak + proje odası) → güney koridoru →
// güneyde toplantı-1, resepsiyon/lobi (giriş), tuvaletler ve teknik oda. Batı cephede sigara terası.
export const FLOOR = { w: 48, d: 84 }
export const ENTRANCE = { x: 24, z: 84, w: 3 }

// kind: zemin dokusu (models.floorMaterial). accent: bölüm rengi şeridi
export const ROOMS = [
  // bölüm odaları (masalar buradadır)
  { id: 'research', name: 'Araştırma Bölümü', x: 0, z: 0, w: 14.5, d: 14, floor: 0x3b5f8c, kind: 'carpet', accent: 0x4aa8ff },
  { id: 'dev', name: 'Yazılım Bölümü', x: 14.5, z: 0, w: 14.5, d: 14, floor: 0x2f6b55, kind: 'carpet', accent: 0x4cc38a },
  { id: 'writing', name: 'Yazı Bölümü', x: 29, z: 0, w: 9.5, d: 14, floor: 0x9a6c3e, kind: 'carpet', accent: 0xffa94d },
  { id: 'review', name: 'Denetim Bölümü', x: 38.5, z: 0, w: 9.5, d: 14, floor: 0x5e4c86, kind: 'carpet', accent: 0xb48cf2 },
  // destek odaları
  { id: 'meeting2', name: 'Toplantı 2', x: 0, z: 17.5, w: 12, d: 10, floor: 0xc4a37c, kind: 'wood' },
  { id: 'tt1', name: 'Düşünce 1', x: 12, z: 17.5, w: 5, d: 10, floor: 0xd8c3a5, kind: 'wood' },
  { id: 'tt2', name: 'Düşünce 2', x: 17, z: 17.5, w: 5, d: 10, floor: 0xd8c3a5, kind: 'wood' },
  { id: 'exec', name: 'Şef Odası', x: 26, z: 17.5, w: 11, d: 10, floor: 0xb98d62, kind: 'wood' },
  { id: 'server', name: 'Sunucu Odası', x: 37, z: 17.5, w: 11, d: 10, floor: 0x3a3f4a, kind: 'servertile' },
  // orta: batı
  { id: 'collab', name: 'İşbirliği Alanı', x: 0, z: 27.5, w: 22, d: 17.5, floor: 0xb88a5e, kind: 'wood' },
  { id: 'salon', name: 'Salon', x: 0, z: 45, w: 22, d: 13, floor: 0xa87a52, kind: 'wood' },
  // orta: doğu
  { id: 'kitchen', name: 'Mutfak & Yemekhane', x: 26, z: 27.5, w: 22, d: 12.5, floor: 0xf0e2bb, kind: 'tiles' },
  { id: 'project', name: 'Proje Odası', x: 26, z: 40, w: 14, d: 18, floor: 0xc4a37c, kind: 'wood' },
  { id: 'tt3', name: 'Düşünce 3', x: 40, z: 40, w: 8, d: 9, floor: 0xd8c3a5, kind: 'wood' },
  { id: 'storage', name: 'Depo', x: 40, z: 49, w: 8, d: 9, floor: 0xcfc6b6, kind: 'tiles' },
  // güney
  { id: 'meeting1', name: 'Toplantı 1', x: 0, z: 61.5, w: 15, d: 22.5, floor: 0xc4a37c, kind: 'wood' },
  { id: 'lobby', name: 'Resepsiyon', x: 15, z: 61.5, w: 18, d: 22.5, floor: 0xc9a37a, kind: 'herring' },
  { id: 'wc1', name: 'Tuvalet', x: 33, z: 61.5, w: 7.5, d: 10, floor: 0xdfe6ec, kind: 'tiles' },
  { id: 'wc2', name: 'Tuvalet', x: 40.5, z: 61.5, w: 7.5, d: 10, floor: 0xdfe6ec, kind: 'tiles' },
  { id: 'tech', name: 'Teknik Oda', x: 33, z: 71.5, w: 15, d: 12.5, floor: 0x3a3f4a, kind: 'servertile' },
]
// koridorlar: kuzey (C1), omurga (N–S) ve güney (C3)
export const CORRIDORS = [
  { id: 'c1', x: 0, z: 14, w: 48, d: 3.5, floor: 0xe6e0d4 },
  { id: 'spine', x: 22, z: 17.5, w: 4, d: 40.5, floor: 0xe6e0d4 },
  { id: 'c3', x: 0, z: 58, w: 48, d: 3.5, floor: 0xe6e0d4 },
]

// Duvarlar: type = outer (tam yükseklik, koyu ahşap) | low (kesit duvarı, kameraya bakan cephe) | glass (alçak taban + cam)
// doors: { at, w } — at: duvar boyunca koordinat (yatay duvarda x, dikey duvarda z)
const G = (x1, z1, x2, z2, doors) => ({ x1, z1, x2, z2, type: 'glass', ...(doors ? { doors } : {}) })
const dr = (...a) => a.map(([at, w = 2.2]) => ({ at, w }))
export const WALLS = [
  { x1: 0, z1: 0, x2: 48, z2: 0, type: 'outer' },
  { x1: 0, z1: 0, x2: 0, z2: 84, type: 'outer', doors: [{ at: 52, w: 2.4 }] }, // teras kapısı (salon)
  { x1: 0, z1: 84, x2: 48, z2: 84, type: 'low', doors: [{ at: ENTRANCE.x, w: ENTRANCE.w }] }, // giriş
  { x1: 48, z1: 0, x2: 48, z2: 84, type: 'low' },
  // bölüm odaları
  G(14.5, 0, 14.5, 14), G(29, 0, 29, 14), G(38.5, 0, 38.5, 14),
  G(0, 14, 48, 14, dr([7.25], [21.75], [33.75], [43.25])),
  // kuzey koridoru ↔ destek odaları (omurga boşluğu x 22–26)
  G(0, 17.5, 22, 17.5, dr([6], [13.3, 1.5], [18.3, 1.5])),
  G(26, 17.5, 48, 17.5, dr([28.5], [42.5, 1.8])),
  G(12, 17.5, 12, 27.5), G(17, 17.5, 17, 27.5), G(37, 17.5, 37, 27.5),
  G(0, 27.5, 22, 27.5), G(26, 27.5, 48, 27.5),
  // omurga duvarları
  G(22, 17.5, 22, 58, dr([41, 2.4], [51.5, 2.4])),
  G(26, 17.5, 26, 58, dr([33, 2.4], [50, 2.4])),
  // orta oda bölmeleri
  G(0, 45, 22, 45, dr([11, 4])),
  G(26, 40, 48, 40),
  G(40, 40, 40, 58, dr([46.5, 1.8], [53.5, 1.8])),
  G(40, 49, 48, 49),
  // güney koridoru
  G(0, 58, 22, 58), G(26, 58, 48, 58),
  G(0, 61.5, 48, 61.5, dr([7.5], [24, 4], [36.75, 1.8], [44.25, 1.8])),
  G(15, 61.5, 15, 84, dr([68, 2.4])),
  G(33, 61.5, 33, 84, dr([77, 1.8])),
  G(40.5, 61.5, 40.5, 71.5), G(33, 71.5, 48, 71.5),
]

// Masalar: ajan masanın kuzeyinde oturur, güneye bakar. Satır-öncelikli sıra: ajanın `desk` dizini burayı gösterir.
const pod = (xs, zs) => zs.flatMap(z => xs.map(x => [x, z]))
export const DESKS = {
  research: pod([2.6, 5.7, 8.8, 11.9], [5.2, 11.0]),
  dev: pod([17.1, 20.2, 23.3, 26.4], [5.2, 11.0]),
  writing: pod([32.2, 35.3], [5.2, 11.0]),
  review: pod([41.7, 44.8], [5.2, 11.0]),
  exec: [[32, 23.2]], // ana agent (Şef odası)
}

// Batı terası (sigara alanı): salonun batı kapısından çıkılır
export const TERRACE = { x: -7, z: 49, w: 7, d: 6, doorZ: 52, ashtray: [-3.6, 52] }
// Teras korkulukları (yalnızca çarpışma; çizimi building.js yapar): [x1, z1, x2, z2]
export const RAILS = [[-7, 49, 0, 49], [-7, 55, 0, 55], [-7, 49, -7, 55]]

// Mobilya ayak izleri (w × d, ry = 0 iken). Yürüme denetimi (scripts/check-nav.mjs) bunları engel sayar.
export const FOOT = {
  plant: [0.7, 0.7], lamp: [0.4, 0.4], bookcase: [2.0, 0.45], sofa: [2.2, 0.9], table: [1.6, 1.0], coffeetable: [1.2, 0.7],
  rack: [0.9, 0.9], counter: [3, 0.75], fridge: [0.9, 0.8], vending: [1.0, 0.8], pool: [2.9, 1.7], foos: [1.8, 0.9],
  recdesk: [4.5, 1.3], bar: [5, 0.95], stool: [0.5, 0.5], cooler: [0.5, 0.45], printer: [0.9, 0.7], toilet: [0.6, 0.6],
  sink: [0.7, 0.5], ashtray: [0.5, 0.5], partition: [0.1, 1.0], chair: [0.6, 0.6], bench: [2.0, 0.6], panel: [1.4, 0.06], tv: [0, 0], rug: [0, 0], sign: [2.6, 0.2],
  microwave: [0, 0], coffee: [0, 0],
}
// [tür, x, z, ry, seçenekler]  (seçenekler: w/d ayak izi ve model parametreleri)
const F = (t, x, z, ry = 0, o = {}) => ({ t, x, z, ry, ...o })
const PI = Math.PI
// Tuvalet odası (kapı kuzeyde): klozetler batı duvarında, lavabolar doğu duvarında
const wc = (x0, w, z0) => [
  F('toilet', x0 + 0.8, z0 + 5.0, PI / 2), F('toilet', x0 + 0.8, z0 + 7.4, PI / 2), F('panel', x0 + 0.75, z0 + 6.2, 0, { w: 1.4, d: 0.06 }),
  F('sink', x0 + w - 0.75, z0 + 5.0, -PI / 2), F('sink', x0 + w - 0.75, z0 + 7.4, -PI / 2),
]
// masa çevresi sandalyeler: n adet, iki uzun kenar + iki uç
const seatsAround = (cx, cz, w, d, n) => {
  const step = (w - 0.8) / n, x0 = cx - w / 2 + 0.4 + step / 2
  return [
    ...Array.from({ length: n }, (_, i) => [F('chair', x0 + i * step, cz - d / 2 - 0.4, 0), F('chair', x0 + i * step, cz + d / 2 + 0.4, PI)]).flat(),
    F('chair', cx - w / 2 - 0.5, cz, PI / 2), F('chair', cx + w / 2 + 0.5, cz, -PI / 2),
  ]
}

export const FURN = [
  // ---- bölüm odaları: kitaplık/panolar kuzey duvarında ----
  F('bookcase', 3.0, 0.45, 0, { w: 2.6 }), F('tv', 7.25, 0.1, 0, { w: 2.4, y: 1.6, kind: 'chart' }), F('bookcase', 11.5, 0.45, 0, { w: 2.6 }), F('plant', 0.8, 13.2), F('plant', 13.6, 13.2, 0, { kind: 2 }),
  F('bookcase', 17.5, 0.45, 0, { w: 2.6 }), F('tv', 21.75, 0.1, 0, { w: 2.4, y: 1.6, kind: 'chart' }), F('bookcase', 26.0, 0.45, 0, { w: 2.6 }), F('plant', 15.3, 13.2, 0, { kind: 1 }), F('plant', 28.2, 13.2),
  F('bookcase', 33.75, 0.45, 0, { w: 2.6 }), F('plant', 29.8, 13.2, 0, { kind: 2 }), F('plant', 37.7, 13.2), F('printer', 37.4, 0.5),
  F('bookcase', 43.25, 0.45, 0, { w: 2.6 }), F('plant', 39.3, 13.2), F('plant', 47.2, 13.2, 0, { kind: 1 }), F('cooler', 47.4, 3.0, -PI / 2),
  // ---- kuzey koridoru ----
  F('plant', 1.2, 16.9), F('bench', 9.5, 17.0, PI), F('cooler', 20.3, 16.9, PI), F('bench', 35.0, 17.0, PI), F('plant', 46.8, 16.9, 0, { kind: 1 }),
  // ---- toplantı 2 ----
  F('table', 6, 22.5, 0, { w: 6.4, d: 1.8 }), ...seatsAround(6, 22.5, 6.4, 1.8, 4), F('tv', 6, 27.4, PI, { w: 2.4, y: 1.7, kind: 'slides' }), F('plant', 0.8, 18.5), F('plant', 11.2, 26.8, 0, { kind: 2 }),
  // ---- düşünce odaları ----
  F('table', 15.2, 22.5, 0, { w: 1.6, d: 1.0 }), F('chair', 15.2, 21.3, 0), F('chair', 15.2, 23.7, PI), F('tv', 14.5, 27.4, PI, { w: 1.4, y: 1.7, kind: 'slides' }), F('plant', 12.9, 26.7),
  F('table', 19.9, 22.5, 0, { w: 1.6, d: 1.0 }), F('chair', 19.9, 21.3, 0), F('chair', 19.9, 23.7, PI), F('tv', 19.5, 27.4, PI, { w: 1.4, y: 1.7, kind: 'chart' }), F('plant', 21.2, 26.7, 0, { kind: 1 }),
  // ---- Şef odası ----
  F('bookcase', 29.5, 27.2, PI, { w: 2.6 }), F('bookcase', 35.0, 27.2, PI, { w: 2.6 }), F('sofa', 36.1, 21.0, -PI / 2, { w: 2.2 }), F('coffeetable', 34.4, 21.0, PI / 2),
  F('rug', 33.5, 21.0, 0, { w: 3.4, d: 3.0, color: 0xd8c3a5 }), F('plant', 26.9, 26.7), F('lamp', 36.3, 18.4), F('tv', 33.5, 17.6, 0, { w: 1.8, y: 1.7, kind: 'chart' }), F('plant', 36.3, 26.7, 0, { kind: 1 }),
  // ---- sunucu odası ----
  ...Array.from({ length: 7 }, (_, i) => F('rack', 38.4 + i * 1.3, 26.9, 0, { seed: i })), ...Array.from({ length: 6 }, (_, i) => F('rack', 39.1 + i * 1.3, 23.4, 0, { seed: i + 7 })), F('plant', 47.2, 18.2, 0, { kind: 1 }),
  // ---- işbirliği alanı: 2 bilardo, langırt, oturma grubu ----
  F('pool', 6.5, 33.0), F('pool', 15.5, 33.0), F('foos', 11.0, 40.5),
  F('sofa', 1.4, 39.0, PI / 2, { w: 2.2 }), F('sofa', 5.0, 44.4, PI, { w: 2.4 }), F('coffeetable', 4.4, 41.4), F('rug', 4.6, 41.4, 0, { w: 6, d: 4.2, color: 0x2f4a5e }),
  F('tv', 21.9, 32.5, -PI / 2, { w: 2.4, y: 1.8, kind: 'chart' }), F('plant', 0.8, 28.3), F('plant', 21.2, 28.3, 0, { kind: 1 }), F('plant', 21.2, 44.2, 0, { kind: 2 }), F('plant', 0.8, 44.2), F('lamp', 1.0, 35.6), F('lamp', 21.0, 40.0),
  // ---- salon ----
  F('table', 10, 51.5, 0, { w: 4.4, d: 1.5 }), ...seatsAround(10, 51.5, 4.4, 1.5, 3),
  F('sofa', 1.5, 47.8, PI / 2, { w: 2.2 }), F('sofa', 1.5, 55.8, PI / 2, { w: 2.2 }), F('coffeetable', 4.0, 55.8, PI / 2), F('rug', 10, 51.5, 0, { w: 7, d: 5, color: 0x7a3f3f }),
  F('tv', 11, 57.9, PI, { w: 2.4, y: 1.7, kind: 'slides' }), F('bookcase', 18.5, 57.7, PI, { w: 2.6 }), F('plant', 21.2, 46.0), F('plant', 21.2, 57.2, 0, { kind: 1 }), F('lamp', 14.5, 57.2), F('lamp', 1.0, 51.0),
  // ---- mutfak & yemekhane ----
  F('counter', 30.6, 28.2, 0, { w: 3.2 }), F('fridge', 27.2, 28.3), F('counter', 36.8, 28.2, 0, { w: 4.4 }), F('microwave', 35.9, 28.2), F('coffee', 38.2, 28.2),
  F('bar', 42.5, 31.0, 0, { w: 5 }), F('stool', 40.8, 32.3), F('stool', 42.5, 32.3), F('stool', 44.2, 32.3), F('vending', 47.3, 34.0, -PI / 2), F('cooler', 47.4, 36.8, -PI / 2),
  F('table', 33.0, 36.0, 0, { w: 2.4, d: 1.1 }), F('stool', 31.4, 36.0), F('stool', 34.6, 36.0), F('table', 39.5, 36.0, 0, { w: 2.4, d: 1.1 }), F('stool', 37.9, 36.0), F('stool', 41.1, 36.0),
  F('plant', 47.2, 28.3, 0, { kind: 2 }), F('plant', 26.8, 39.2), F('plant', 47.2, 39.2, 0, { kind: 1 }),
  // ---- proje odası ----
  F('table', 33.6, 49, 0, { w: 7, d: 1.8 }), ...seatsAround(33.6, 49, 7, 1.8, 4), F('tv', 33.6, 57.9, PI, { w: 3.0, y: 1.7, kind: 'slides' }), F('bookcase', 30.5, 40.45, 0, { w: 2.6 }), F('bookcase', 36.5, 40.45, 0, { w: 2.6 }),
  F('plant', 26.8, 41.0, 0, { kind: 2 }), F('plant', 39.3, 41.0), F('plant', 39.3, 57.2, 0, { kind: 1 }), F('lamp', 26.8, 57.0),
  // ---- düşünce 3 + depo ----
  F('table', 45.0, 42.8, 0, { w: 1.8, d: 1.0 }), F('chair', 45.0, 41.7, 0), F('chair', 45.0, 43.9, PI), F('tv', 47.9, 44.5, -PI / 2, { w: 1.4, y: 1.7, kind: 'chart' }), F('plant', 47.2, 48.2),
  F('bookcase', 47.7, 51.0, -PI / 2, { w: 2.2 }), F('bookcase', 47.7, 53.6, -PI / 2, { w: 2.2 }), F('bookcase', 47.7, 56.2, -PI / 2, { w: 2.2 }), F('printer', 44.0, 49.7, 0), F('cooler', 41.3, 57.4),
  // ---- güney koridoru ----
  F('plant', 1.2, 60.7), F('bench', 10, 58.5), F('cooler', 29.5, 58.5), F('bench', 40, 58.5), F('plant', 46.8, 60.7, 0, { kind: 1 }),
  // ---- omurga ----
  F('plant', 25.35, 18.6, 0, { kind: 2 }), F('cooler', 25.4, 45.5, -PI / 2), F('plant', 22.65, 57.2, 0, { kind: 1 }),
  // ---- toplantı 1 ----
  F('table', 7.5, 72.5, 0, { w: 8.4, d: 2.2 }), ...seatsAround(7.5, 72.5, 8.4, 2.2, 5), F('tv', 7.5, 83.9, PI, { w: 3.0, y: 1.7, kind: 'slides' }), F('bookcase', 0.45, 66.0, PI / 2, { w: 2.6 }), F('plant', 0.8, 62.4), F('plant', 14.2, 83.2, 0, { kind: 2 }), F('lamp', 14.4, 62.3),
  // ---- resepsiyon / lobi ----
  F('recdesk', 24, 73, 0, { w: 4.5 }), F('sign', 24, 71.3, 0), F('sofa', 16.6, 80.0, PI / 2, { w: 2.2 }), F('sofa', 31.4, 80.0, -PI / 2, { w: 2.2 }), F('coffeetable', 18.6, 80.0, PI / 2), F('coffeetable', 29.4, 80.0, PI / 2),
  F('plant', 16.0, 62.5), F('plant', 32.0, 62.5, 0, { kind: 2 }), F('plant', 16.0, 83.2, 0, { kind: 1 }), F('plant', 32.0, 83.2), F('lamp', 16.0, 76.0), F('lamp', 32.0, 76.0),
  F('rug', 24, 82.4, 0, { w: 3, d: 1.6, color: 0x2c313f }), F('rug', 24, 66.5, 0, { w: 6, d: 4, color: 0xd8c3a5 }),
  // ---- tuvaletler + teknik oda ----
  ...wc(33, 7.5, 61.5), ...wc(40.5, 7.5, 61.5),
  ...Array.from({ length: 9 }, (_, i) => F('rack', 35.6 + i * 1.3, 83.2, 0, { seed: i + 3 })), ...Array.from({ length: 8 }, (_, i) => F('rack', 36.3 + i * 1.3, 79.6, 0, { seed: i + 11 })),
  // ---- teras ----
  F('ashtray', -3.6, 52), F('bench', -5.0, 49.8, 0, { w: 2.0 }), F('bench', -5.0, 54.2, PI, { w: 2.0 }), F('plant', -6.55, 51.0), F('plant', -6.55, 53.0, 0, { kind: 1 }),
  // ---- masa bölmeleri ----
  ...Object.entries(DESKS).filter(([room]) => room !== 'exec').flatMap(([, list]) => list.flatMap(([x, z]) => [F('partition', x - 1.15, z, 0, { len: 1.0 }), F('partition', x + 1.15, z, 0, { len: 1.0 })])),
]
