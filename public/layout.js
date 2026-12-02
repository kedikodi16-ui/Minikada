// Kat planı: tek yerde tanımlı. Birim ≈ metre. x doğuya, z güneye (kameraya) doğru artar.
export const FLOOR = { w: 40, d: 28 }

// door: { side: 'N'|'S', at: koordinat } — kapı boşluğu 2 birim
export const ROOMS = [
  { id: 'research', name: 'Araştırma Ofisi', x: 0, z: 0, w: 14, d: 12, floor: 0xcfe8ff, door: { side: 'S', at: 7 } },
  { id: 'dev', name: 'Yazılım Ofisi', x: 14, z: 0, w: 14, d: 12, floor: 0xd8f0d0, door: { side: 'S', at: 21 } },
  { id: 'writing', name: 'Yazı Odası', x: 28, z: 0, w: 12, d: 12, floor: 0xffe9c7, door: { side: 'S', at: 34 } },
  { id: 'reception', name: 'Resepsiyon', x: 0, z: 16, w: 8, d: 12, floor: 0xf6d6e4, door: { side: 'N', at: 4 } },
  { id: 'review', name: 'Denetim Odası', x: 8, z: 16, w: 8, d: 12, floor: 0xe3d7f7, door: { side: 'N', at: 12 } },
  { id: 'meeting', name: 'Toplantı Odası', x: 16, z: 16, w: 10, d: 12, floor: 0xd3f1ee, door: { side: 'N', at: 21 } },
  { id: 'exec', name: 'Yönetici Odası', x: 26, z: 16, w: 6, d: 12, floor: 0xffdcd2, door: { side: 'N', at: 29 } },
  { id: 'kitchen', name: 'Mutfak', x: 32, z: 16, w: 8, d: 6, floor: 0xfff3b8, door: { side: 'N', at: 36 } },
  { id: 'wc1', name: 'Tuvalet', x: 32, z: 22, w: 4, d: 6, floor: 0xdff3f7, door: { side: 'N', at: 34 } },
  { id: 'wc2', name: 'Tuvalet', x: 36, z: 22, w: 4, d: 6, floor: 0xdff3f7, door: { side: 'N', at: 38 } },
]
export const CORRIDOR = { x: 0, z: 12, w: 40, d: 4, floor: 0xf2eee6 }

const grid = (x0, z0, cols, rows, dx, dz) => {
  const out = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([x0 + c * dx, z0 + r * dz])
  return out
}

// Masa konumları (robot masanın kuzeyinde oturur, güneye = kameraya bakar)
export const DESKS = {
  research: grid(2.5, 4, 4, 2, 3, 5),
  dev: grid(16.5, 4, 4, 2, 3, 5),
  writing: grid(31.5, 4, 2, 2, 5, 5),
  review: [[10, 20], [14, 20], [12, 25]],
  exec: [[29, 20]], // ana agent (tek masa)
}

// Doğu terası (sigara alanı): koridorun doğu ucundaki kapıdan çıkılır
export const TERRACE = { x: 40, z: 11, w: 6, d: 6, doorZ: 14, ashtray: [43.6, 14.0] }
