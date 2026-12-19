import type { FieldReport, TrapUnit } from "./types"
import { daysUntil } from "./utils"

/**
 * Batas kabupaten dan kota Jawa Timur (38 wilayah) dari geoBoundaries, sumber BPS dan OCHA,
 * lisensi CC BY 3.0 IGO. File ada di public/geo/jatim-kabkota.json dan sudah disederhanakan.
 */
export const REGION_SOURCE = "Batas wilayah: BPS dan OCHA lewat geoBoundaries (CC BY 3.0 IGO)"
export const JATIM_BOUNDS: [[number, number], [number, number]] = [
  [110.85, -8.85],
  [114.65, -6.7],
]

type Ring = [number, number][]
type PolygonCoords = Ring[]
export interface RegionFeature {
  type: "Feature"
  properties: { name: string }
  geometry: { type: "Polygon", coordinates: PolygonCoords } | { type: "MultiPolygon", coordinates: PolygonCoords[] }
}
export interface RegionCollection {
  type: "FeatureCollection"
  features: RegionFeature[]
}

let cache: Promise<RegionCollection> | null = null

export function loadRegions(): Promise<RegionCollection> {
  if (!cache) {
    cache = fetch("/geo/jatim-kabkota.json")
      .then((r) => {
        if (!r.ok) throw new Error("Batas wilayah gagal dimuat")
        return r.json() as Promise<RegionCollection>
      })
      .catch((e) => {
        cache = null
        throw e
      })
  }
  return cache
}

const polygonsOf = (f: RegionFeature): PolygonCoords[] =>
  f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]

function inRing(x: number, y: number, ring: Ring) {
  let inside = false
  ring.forEach(([xi, yi], i) => {
    const [xj, yj] = ring[i === 0 ? ring.length - 1 : i - 1]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi) inside = !inside
  })
  return inside
}

export function regionOf(lng: number, lat: number, regions: RegionCollection): string | null {
  const hit = regions.features.find((f) =>
    polygonsOf(f).some((p) => inRing(lng, lat, p[0]) && !p.slice(1).some((h) => inRing(lng, lat, h))),
  )
  return hit?.properties.name ?? null
}

/** Titik label di tengah poligon terbesar sebuah wilayah. */
export function labelPoint(f: RegionFeature): [number, number] {
  const area = (r: Ring) =>
    Math.abs(r.reduce((s, [x, y], i) => s + x * r[i === 0 ? r.length - 1 : i - 1][1] - r[i === 0 ? r.length - 1 : i - 1][0] * y, 0)) / 2
  const ring = [...polygonsOf(f)].sort((a, b) => area(b[0]) - area(a[0]))[0][0]
  const xs = ring.map((p) => p[0])
  const ys = ring.map((p) => p[1])
  const cx = xs.reduce((a, b) => a + b, 0) / xs.length
  const cy = ys.reduce((a, b) => a + b, 0) / ys.length
  if (inRing(cx, cy, ring)) return [cx, cy]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const grid = Array.from({ length: 15 }, (_, i) =>
    Array.from({ length: 15 }, (_, j) => [x0 + ((x1 - x0) * (i + 0.5)) / 15, y0 + ((y1 - y0) * (j + 0.5)) / 15] as [number, number]),
  ).flat()
  return (
    grid.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy)).find(([x, y]) => inRing(x, y, ring)) ?? [
      cx,
      cy,
    ]
  )
}

export interface RegionStat {
  name: string
  units: number
  online: number
  visits: number
  avg: number | null
  last: string | null
}

/** Statistik per wilayah: unit terpasang dan rata-rata tangkapan hama 30 hari terakhir. */
export function regionStats(units: TrapUnit[], reports: FieldReport[], regions: RegionCollection, isOnline: (u: TrapUnit) => boolean) {
  const unitRegion = new Map<string, string>()
  units.forEach((u) => {
    if (!Number.isFinite(u.latitude) || !Number.isFinite(u.longitude)) return
    const r = regionOf(u.longitude, u.latitude, regions)
    if (r) unitRegion.set(u.id, r)
  })
  const stats = new Map<string, RegionStat>()
  regions.features.forEach((f) =>
    stats.set(f.properties.name, { name: f.properties.name, units: 0, online: 0, visits: 0, avg: null, last: null }),
  )
  units.forEach((u) => {
    const r = unitRegion.get(u.id)
    const s = r ? stats.get(r) : undefined
    if (!s || u.status === "gudang") return
    s.units += 1
    if (isOnline(u)) s.online += 1
  })
  const sums = new Map<string, number>()
  reports.forEach((rep) => {
    const r = rep.unit_id ? unitRegion.get(rep.unit_id) : undefined
    const s = r ? stats.get(r) : undefined
    if (!s) return
    const n = daysUntil(rep.visit_date)
    if (n === null || n < -30) return
    s.visits += 1
    sums.set(s.name, (sums.get(s.name) ?? 0) + rep.pest_count)
    if (!s.last || rep.visit_date > s.last) s.last = rep.visit_date
  })
  stats.forEach((s) => {
    if (s.visits) s.avg = Math.round((sums.get(s.name) ?? 0) / s.visits)
  })
  return { stats, unitRegion }
}

/** Poligon lingkaran kecil di sekitar titik, dipakai untuk pilar 3D unit. */
export function circlePolygon(lng: number, lat: number, radiusM: number, steps = 28): Ring {
  const dLat = radiusM / 111320
  const dLng = radiusM / (111320 * Math.cos((lat * Math.PI) / 180))
  const ring = Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2
    return [lng + Math.cos(a) * dLng, lat + Math.sin(a) * dLat] as [number, number]
  })
  return [...ring, ring[0]]
}
