// Kat planı: TEK veri kaynağı. Plan görseli Blender (bpy) ile 8 karo hâlinde modellendi (scripts/plan-src, scripts/build-plan.py),
// public/plan-data.js içine birleştirildi (180° döndürülmüş: giriş/asansör holü güneyde, sokağa bakar). Birim ≈ metre; x doğuya, z güneye.
import { PLAN } from './plan-data.js'

export { PLAN }
export const FLOOR = { w: PLAN.W, d: PLAN.D }
export const ENTRANCE = PLAN.entrance

// bölümler (açık ofis kabinleri bu renkli bölümlere ayrılır; masa sırası SEATS ile aynıdır)
export const ZONES = [
  { id: 'research', name: 'Araştırma Bölümü', accent: 0x4aa8ff, virtual: true },
  { id: 'dev', name: 'Yazılım Bölümü', accent: 0x4cc38a, virtual: true },
  { id: 'writing', name: 'Yazı Bölümü', accent: 0xffa94d, virtual: true },
  { id: 'review', name: 'Denetim Bölümü', accent: 0xb48cf2, virtual: true },
  { id: 'exec', name: 'Şef Odası', accent: 0xff6b6b, virtual: true },
]
export const PLAN_ROOMS = PLAN.rooms.map(r => ({ id: r.id, name: r.name_tr, x: r.x0, z: r.z0, w: r.x1 - r.x0, d: r.z1 - r.z0 }))
export const ROOMS = [...ZONES, ...PLAN_ROOMS]

// Oturma noktaları: { x, z, ry (oturanın baktığı yön), desk:[x,z], pod, kind }. Ajanın `desk` dizini SEATS[oda][desk]'i gösterir.
export const SEATS = PLAN.seats
export const ALL_SEATS = Object.entries(SEATS).flatMap(([zone, list]) => list.map((s, i) => ({ ...s, zone, i })))
