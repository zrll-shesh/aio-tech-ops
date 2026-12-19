"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import "maplibre-gl/dist/maplibre-gl.css"
import type { GeoJSONSource, Map as MlMap, MapGeoJSONFeature, Marker, StyleSpecification } from "maplibre-gl"
import { Box, Compass, Expand, Layers, Mountain, Navigation, RotateCcw, Satellite, Shrink, Square } from "lucide-react"
import type { TrapUnit } from "@/lib/types"
import { UNIT_STATUS_META } from "@/lib/constants"
import { useTheme } from "@/lib/theme"
import { useTable } from "@/lib/store"
import { unitSignal } from "@/lib/insights"
import {
  circlePolygon,
  JATIM_BOUNDS,
  labelPoint,
  loadRegions,
  REGION_SOURCE,
  regionStats,
  type RegionCollection,
  type RegionStat,
} from "@/lib/geo"
import { cn, fmtDate } from "@/lib/utils"

type Mode = "wilayah" | "medan" | "datar"
type Base = "peta" | "satelit"
type Metric = "hama" | "unit"

const STYLE_LIGHT = "https://tiles.openfreemap.org/styles/positron"
const STYLE_DARK = "https://tiles.openfreemap.org/styles/dark"
const GLYPHS = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf"
const DEM_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
const SAT_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"

/** Skala warna berurutan satu arah, dari muda ke pekat. */
const RAMP: Record<Metric, string[]> = {
  hama: ["#fdecc8", "#f8c374", "#ec8f3e", "#cf5a2a", "#9c2f1c"],
  unit: ["#d8efdc", "#9fd3ad", "#5cae7b", "#2a8653", "#0d5b34"],
}

const MODE_VIEW: Record<Mode, { pitch: number, bearing: number }> = {
  wilayah: { pitch: 52, bearing: -14 },
  medan: { pitch: 64, bearing: -28 },
  datar: { pitch: 0, bearing: 0 },
}

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

function satelliteStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: GLYPHS,
    sources: {
      sat: {
        type: "raster",
        tiles: [SAT_TILES],
        tileSize: 256,
        maxzoom: 19,
        attribution: "Citra satelit Esri, Maxar, Earthstar Geographics",
      },
    },
    layers: [{ id: "sat", type: "raster", source: "sat" }],
  }
}

function fallbackStyle(dark: boolean): StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: "bg", type: "background", paint: { "background-color": dark ? "#0b1510" : "#e9efea" } }],
  }
}

export function UnitMap({
  units,
  selectedId,
  onSelect,
  className = "h-[460px] sm:h-[540px]",
}: {
  units: TrapUnit[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  className?: string
}) {
  const { resolved } = useTheme()
  const dark = resolved === "dark"
  const reports = useTable("field_reports")
  const wrapRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const libRef = useRef<typeof import("maplibre-gl") | null>(null)
  const markersRef = useRef(new Map<string, { marker: Marker, el: HTMLDivElement }>())
  const tourRef = useRef<{ stop: boolean } | null>(null)
  const onSelectRef = useRef(onSelect)
  const fittedRef = useRef(false)
  const styleGuard = useRef<{ pending: boolean, timer: number }>({ pending: false, timer: 0 })
  const darkRef = useRef(dark)

  const [mode, setMode] = useState<Mode>("wilayah")
  const [base, setBase] = useState<Base>("peta")
  const [metric, setMetric] = useState<Metric>("hama")
  const [regions, setRegions] = useState<RegionCollection | null>(null)
  const [ready, setReady] = useState(false)
  const [styleTick, setStyleTick] = useState(0)
  const [failed, setFailed] = useState(false)
  const [touring, setTouring] = useState(false)
  const [full, setFull] = useState(false)
  const [hover, setHover] = useState<RegionStat | null>(null)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    loadRegions()
      .then(setRegions)
      .catch(() => setRegions({ type: "FeatureCollection", features: [] }))
  }, [])

  const computed = useMemo(() => {
    if (!regions) return null
    const { stats, unitRegion } = regionStats(units, reports.rows, regions, (u) => unitSignal(u).online)
    const values = [...stats.values()].map((s) => (metric === "hama" ? (s.avg ?? 0) : s.units))
    const max = Math.max(1, ...values)
    const regionFC = {
      type: "FeatureCollection" as const,
      features: regions.features.map((f) => {
        const s = stats.get(f.properties.name)!
        const v = metric === "hama" ? s.avg : s.units || null
        const has = v !== null && v > 0
        const t = has ? v / max : 0
        return {
          ...f,
          properties: {
            name: f.properties.name,
            has,
            t,
            h: has ? 3000 + t * 36000 : 700,
          },
        }
      }),
    }
    const labelFC = {
      type: "FeatureCollection" as const,
      features: regions.features
        .filter((f) => (stats.get(f.properties.name)?.units ?? 0) > 0)
        .map((f) => ({
          type: "Feature" as const,
          properties: { name: f.properties.name },
          geometry: { type: "Point" as const, coordinates: labelPoint(f) },
        })),
    }
    const latest = new Map<string, number>()
    const ordered = [...reports.rows].sort((a, b) => a.visit_date.localeCompare(b.visit_date))
    ordered.forEach((r) => {
      if (r.unit_id) latest.set(r.unit_id, r.pest_count)
    })
    const maxCatch = Math.max(1, ...latest.values())
    const pillarFC = {
      type: "FeatureCollection" as const,
      features: units
        .filter((u) => u.status !== "gudang" && Number.isFinite(u.latitude) && Number.isFinite(u.longitude))
        .map((u) => {
          const regionName = unitRegion.get(u.id)
          const regionH = regionFC.features.find((f) => f.properties.name === regionName)?.properties.h ?? 0
          const c = (latest.get(u.id) ?? 0) / maxCatch
          return {
            type: "Feature" as const,
            properties: {
              id: u.id,
              color: UNIT_STATUS_META[u.status].color,
              baseW: regionH,
              topW: regionH + 5000 + c * 16000,
              topM: 400 + c * 2600,
            },
            geometry: { type: "Polygon" as const, coordinates: [circlePolygon(u.longitude, u.latitude, 800)] },
          }
        }),
    }
    return { stats, regionFC, labelFC, pillarFC, max }
  }, [regions, units, reports.rows, metric])

  /* Pembuatan peta */
  useEffect(() => {
    let cancelled = false
    let timer = 0
    const markers = markersRef.current
    void import("maplibre-gl")
      .then((lib) => {
        if (cancelled || !boxRef.current || mapRef.current) return
        libRef.current = lib
        lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs")
        const guard = styleGuard.current
        guard.pending = true
        const map = new lib.Map({
          container: boxRef.current,
          style: dark ? STYLE_DARK : STYLE_LIGHT,
          bounds: JATIM_BOUNDS as [[number, number], [number, number]],
          fitBoundsOptions: { padding: 24 },
          pitch: MODE_VIEW.wilayah.pitch,
          bearing: MODE_VIEW.wilayah.bearing,
          maxPitch: 78,
          attributionControl: { compact: true, customAttribution: REGION_SOURCE },
          cooperativeGestures: true,
          locale: {
            "CooperativeGesturesHandler.WindowsHelpText": "Tahan Ctrl lalu scroll untuk zoom peta",
            "CooperativeGesturesHandler.MacHelpText": "Tahan Cmd lalu scroll untuk zoom peta",
            "CooperativeGesturesHandler.MobileHelpText": "Gunakan dua jari untuk menggeser peta",
            "NavigationControl.ZoomIn": "Perbesar",
            "NavigationControl.ZoomOut": "Perkecil",
            "NavigationControl.ResetBearing": "Arahkan ke utara",
          },
        })
        mapRef.current = map
        map.addControl(new lib.NavigationControl({ visualizePitch: true, showCompass: true }), "bottom-right")
        const switchToFallback = () => {
          if (!guard.pending) return
          guard.pending = false
          window.clearTimeout(guard.timer)
          map.setStyle(fallbackStyle(darkRef.current))
        }
        map.on("style.load", () => {
          guard.pending = false
          window.clearTimeout(guard.timer)
          setStyleTick((n) => n + 1)
        })
        map.once("load", () => {
          setReady(true)
          boxRef.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show")
        })
        map.on("error", (e) => {
          const msg = String((e as { error?: { message?: string } }).error?.message ?? "")
          if (guard.pending && /style|fetch|Failed|NetworkError|status/i.test(msg)) switchToFallback()
        })
        guard.timer = window.setTimeout(switchToFallback, 8000)
        timer = guard.timer
      })
      .catch(() => setFailed(true))
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      if (tourRef.current) tourRef.current.stop = true
      markers.forEach(({ marker }) => marker.remove())
      markers.clear()
      mapRef.current?.remove()
      mapRef.current = null
    }
    // Peta dibuat sekali, perubahan tema ditangani efek lain
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* Ganti gaya dasar saat tema atau pilihan peta berubah */
  const firstStyle = useRef(true)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (firstStyle.current) {
      firstStyle.current = false
      if (base === "peta") return
    }
    const guard = styleGuard.current
    guard.pending = true
    window.clearTimeout(guard.timer)
    guard.timer = window.setTimeout(() => {
      if (!guard.pending) return
      guard.pending = false
      map.setStyle(fallbackStyle(dark))
    }, 8000)
    map.setStyle(base === "satelit" ? satelliteStyle() : dark ? STYLE_DARK : STYLE_LIGHT)
  }, [base, dark])

  useEffect(() => {
    darkRef.current = dark
  }, [dark])

  /* Lapisan data: dipasang ulang setiap gaya selesai dimuat */
  useEffect(() => {
    const map = mapRef.current
    if (!map || !computed || !styleTick || !map.isStyleLoaded()) return
    const ramp = RAMP[metric]
    const colorExpr = [
      "case",
      ["get", "has"],
      ["interpolate", ["linear"], ["get", "t"], 0, ramp[0], 0.25, ramp[1], 0.5, ramp[2], 0.75, ramp[3], 1, ramp[4]],
      dark ? "#1c2a22" : "#dfe6e1",
    ] as unknown as string
    const sat = base === "satelit"

    const ensureSource = (id: string, data: unknown) => {
      const src = map.getSource(id) as GeoJSONSource | undefined
      if (src) src.setData(data as never)
      else map.addSource(id, { type: "geojson", data: data as never, promoteId: "name" })
    }
    ensureSource("regions", computed.regionFC)
    ensureSource("region-labels", computed.labelFC)
    if (!map.getSource("pillars")) map.addSource("pillars", { type: "geojson", data: computed.pillarFC as never })
    else (map.getSource("pillars") as GeoJSONSource).setData(computed.pillarFC as never)
    const dem = {
      type: "raster-dem" as const,
      tiles: [DEM_TILES],
      encoding: "terrarium" as const,
      tileSize: 256,
      maxzoom: 14,
      attribution: "Elevasi Mapzen dan AWS Open Data",
    }
    if (!map.getSource("dem")) map.addSource("dem", dem)
    if (!map.getSource("dem-shade")) map.addSource("dem-shade", dem)

    const add = (layer: Parameters<MlMap["addLayer"]>[0]) => {
      if (!map.getLayer(layer.id)) map.addLayer(layer)
    }
    add({
      id: "hillshade",
      type: "hillshade",
      source: "dem-shade",
      paint: {
        "hillshade-exaggeration": 0.55,
        "hillshade-shadow-color": dark ? "#000000" : "#4a5a50",
        "hillshade-highlight-color": dark ? "#2b3a31" : "#ffffff",
        "hillshade-accent-color": dark ? "#0d1a12" : "#7c8f83",
      },
    })
    add({ id: "regions-flat", type: "fill", source: "regions", paint: { "fill-color": colorExpr, "fill-opacity": 0.5 } })
    add({
      id: "regions-3d",
      type: "fill-extrusion",
      source: "regions",
      paint: {
        "fill-extrusion-color": colorExpr,
        "fill-extrusion-height": [
          "case",
          ["boolean", ["feature-state", "hover"], false],
          ["*", ["get", "h"], 1.12],
          ["get", "h"],
        ] as unknown as number,
        "fill-extrusion-base": 0,
        "fill-extrusion-opacity": 0.92,
        "fill-extrusion-vertical-gradient": true,
      },
    })
    add({
      id: "regions-line",
      type: "line",
      source: "regions",
      paint: {
        "line-color": sat ? "#ffffff" : dark ? "#6f8a7a" : "#ffffff",
        "line-width": ["case", ["boolean", ["feature-state", "hover"], false], 2.6, 0.9] as unknown as number,
        "line-opacity": 0.9,
      },
    })
    add({
      id: "pillars",
      type: "fill-extrusion",
      source: "pillars",
      paint: {
        "fill-extrusion-color": ["get", "color"] as unknown as string,
        "fill-extrusion-opacity": 0.95,
        "fill-extrusion-vertical-gradient": true,
      },
    })
    if (map.getStyle().glyphs) {
      add({
        id: "region-labels",
        type: "symbol",
        source: "region-labels",
        layout: {
          "text-field": ["get", "name"] as unknown as string,
          "text-font": ["Noto Sans Bold"],
          "text-size": 12,
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": sat || dark ? "#ffffff" : "#173d28",
          "text-halo-color": sat || dark ? "rgba(0,0,0,0.7)" : "rgba(255,255,255,0.9)",
          "text-halo-width": 1.6,
        },
      })
    }

    map.setPaintProperty("regions-3d", "fill-extrusion-color", colorExpr)
    map.setPaintProperty("regions-flat", "fill-color", colorExpr)
    map.setPaintProperty("regions-flat", "fill-opacity", mode === "medan" ? 0.32 : sat ? 0.6 : 0.78)
    map.setLayoutProperty("regions-3d", "visibility", mode === "wilayah" ? "visible" : "none")
    map.setLayoutProperty("regions-flat", "visibility", mode === "wilayah" ? "none" : "visible")
    map.setLayoutProperty("hillshade", "visibility", mode === "medan" && !sat ? "visible" : "none")
    map.setLayoutProperty("pillars", "visibility", mode === "datar" ? "none" : "visible")
    map.setPaintProperty("pillars", "fill-extrusion-base", (mode === "wilayah" ? ["get", "baseW"] : 0) as unknown as number)
    map.setPaintProperty("pillars", "fill-extrusion-height", ["get", mode === "wilayah" ? "topW" : "topM"] as unknown as number)
    try {
      map.setTerrain(mode === "medan" ? { source: "dem", exaggeration: 1.7 } : null)
    } catch {
      /* elevasi tidak tersedia */
    }
    try {
      map.setSky({
        "sky-color": dark ? "#0a1a12" : "#bfe3f0",
        "horizon-color": dark ? "#17301f" : "#eef6f1",
        "fog-color": dark ? "#0b1510" : "#eef3ef",
        "sky-horizon-blend": 0.6,
        "horizon-fog-blend": 0.7,
        "fog-ground-blend": 0.4,
      })
    } catch {
      /* langit tidak didukung */
    }
  }, [computed, styleTick, mode, metric, base, dark])

  /* Hover dan klik wilayah */
  useEffect(() => {
    const map = mapRef.current
    const lib = libRef.current
    if (!map || !lib || !ready || !computed) return
    let hovered: string | null = null
    const layers = ["regions-3d", "regions-flat"]
    const clear = () => {
      if (hovered !== null && map.getSource("regions")) map.setFeatureState({ source: "regions", id: hovered }, { hover: false })
      hovered = null
      setHover(null)
      map.getCanvas().style.cursor = ""
    }
    const move = (e: { features?: MapGeoJSONFeature[] }) => {
      const f = e.features?.[0]
      const name = f ? String(f.properties?.name ?? "") : ""
      if (!name) return clear()
      if (hovered !== name) {
        if (hovered !== null) map.setFeatureState({ source: "regions", id: hovered }, { hover: false })
        hovered = name
        map.setFeatureState({ source: "regions", id: name }, { hover: true })
        setHover(computed.stats.get(name) ?? null)
      }
      map.getCanvas().style.cursor = "pointer"
    }
    const pillarClick = (e: { features?: MapGeoJSONFeature[] }) => {
      const id = e.features?.[0]?.properties?.id
      if (id) onSelectRef.current?.(String(id))
    }
    layers.forEach((l) => {
      map.on("mousemove", l, move)
      map.on("mouseleave", l, clear)
    })
    map.on("click", "pillars", pillarClick)
    layers.forEach((l) => map.on("click", l, move))
    return () => {
      layers.forEach((l) => {
        map.off("mousemove", l, move)
        map.off("mouseleave", l, clear)
        map.off("click", l, move)
      })
      map.off("click", "pillars", pillarClick)
    }
  }, [ready, computed])

  /* Penanda unit (HTML) dengan denyut untuk unit online */
  useEffect(() => {
    const map = mapRef.current
    const lib = libRef.current
    if (!map || !lib || !ready) return
    const store = markersRef.current
    const keep = new Set<string>()
    units.forEach((u) => {
      if (!Number.isFinite(u.latitude) || !Number.isFinite(u.longitude)) return
      keep.add(u.id)
      const meta = UNIT_STATUS_META[u.status]
      const online = unitSignal(u).online
      let entry = store.get(u.id)
      if (!entry) {
        const el = document.createElement("div")
        el.className = "aio-marker"
        el.innerHTML = '<span class="aio-marker-ring"></span><span class="aio-marker-dot"></span><span class="aio-marker-tag"></span>'
        el.addEventListener("click", (ev) => {
          ev.stopPropagation()
          onSelectRef.current?.(u.id)
        })
        const marker = new lib.Marker({ element: el, anchor: "center" }).setLngLat([u.longitude, u.latitude]).addTo(map)
        entry = { marker, el }
        store.set(u.id, entry)
      }
      entry.marker.setLngLat([u.longitude, u.latitude])
      entry.el.style.setProperty("--c", meta.color)
      entry.el.classList.toggle("is-online", online && !reduceMotion())
      entry.el.classList.toggle("is-selected", u.id === selectedId)
      entry.el.title = `${u.code} ${u.name}`
      const tag = entry.el.querySelector(".aio-marker-tag")
      if (tag) tag.textContent = u.code
    })
    store.forEach((v, id) => {
      if (!keep.has(id)) {
        v.marker.remove()
        store.delete(id)
      }
    })
  }, [units, selectedId, ready])

  /* Kamera: sesuaikan mode, dan terbang ke unit yang dipilih */
  const overview = useCallback(
    (m: Mode, animate = true) => {
      const map = mapRef.current
      const lib = libRef.current
      if (!map || !lib) return
      const view = MODE_VIEW[m]
      if (m === "medan") {
        const pts = units.filter((u) => u.status !== "gudang" && Number.isFinite(u.latitude))
        if (pts.length) {
          const b = new lib.LngLatBounds()
          pts.forEach((u) => b.extend([u.longitude, u.latitude]))
          map.fitBounds(b, {
            padding: 70,
            pitch: view.pitch,
            bearing: view.bearing,
            maxZoom: 10.5,
            duration: animate && !reduceMotion() ? 1800 : 0,
          })
          return
        }
      }
      const cam = map.cameraForBounds(JATIM_BOUNDS, { padding: { top: 56, bottom: 40, left: 8, right: 8 } })
      const extra = m === "datar" ? 0 : 0.5
      map.easeTo({
        center: cam?.center ?? [112.75, -7.75],
        zoom: (cam?.zoom ?? 7.2) + extra,
        pitch: view.pitch,
        bearing: view.bearing,
        duration: animate && !reduceMotion() ? 1600 : 0,
      })
    },
    [units],
  )

  useEffect(() => {
    if (!ready) return
    if (!fittedRef.current) {
      fittedRef.current = true
      overview(mode, false)
      return
    }
    overview(mode)
    // Kamera hanya diatur ulang saat mode berganti
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !selectedId || touring) return
    const u = units.find((x) => x.id === selectedId)
    if (!u || !Number.isFinite(u.latitude)) return
    map.flyTo({
      center: [u.longitude, u.latitude],
      zoom: Math.max(map.getZoom(), mode === "medan" ? 12 : 10),
      pitch: MODE_VIEW[mode].pitch,
      duration: reduceMotion() ? 0 : 1400,
      essential: true,
    })
    // Hanya saat pilihan unit berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, ready])

  /* Tur 3D: kamera terbang ke setiap unit seperti drone */
  const startTour = async () => {
    const map = mapRef.current
    if (!map) return
    if (tourRef.current) {
      tourRef.current.stop = true
      return
    }
    const stops = units.filter((u) => u.status !== "gudang" && Number.isFinite(u.latitude)).sort((a, b) => a.longitude - b.longitude)
    if (!stops.length) return
    const run = { stop: false }
    tourRef.current = run
    setTouring(true)
    if (mode !== "medan") setMode("medan")
    const halt = () => {
      run.stop = true
    }
    map.once("dragstart", halt)
    map.once("wheel", halt)
    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms))
    let bearing = map.getBearing()
    await wait(900)
    for (const u of stops) {
      if (run.stop) break
      bearing += 55
      const mk = markersRef.current.get(u.id)
      markersRef.current.forEach(({ el }) => el.classList.remove("is-touring"))
      mk?.el.classList.add("is-touring")
      map.flyTo({ center: [u.longitude, u.latitude], zoom: 11.3, pitch: 66, bearing, duration: reduceMotion() ? 0 : 3600, essential: true })
      await wait(reduceMotion() ? 600 : 4600)
      if (run.stop) break
      if (!reduceMotion()) {
        map.easeTo({ bearing: bearing + 40, duration: 2600, easing: (t) => t })
        await wait(2700)
      }
    }
    markersRef.current.forEach(({ el }) => el.classList.remove("is-touring"))
    tourRef.current = null
    setTouring(false)
    if (!run.stop) overview("medan")
  }

  /* Layar penuh */
  useEffect(() => {
    const onFs = () => {
      setFull(document.fullscreenElement === wrapRef.current)
      window.setTimeout(() => mapRef.current?.resize(), 80)
    }
    document.addEventListener("fullscreenchange", onFs)
    return () => document.removeEventListener("fullscreenchange", onFs)
  }, [])
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void wrapRef.current?.requestFullscreen?.()
  }

  const legendTicks = computed ? [0, 0.5, 1].map((t) => Math.round(t * computed.max)) : [0, 0, 0]
  const ramp = RAMP[metric]

  if (failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-2xl bg-surface-2 p-6 text-center text-sm text-ink-3 ring-1 ring-[var(--line)]",
          className,
        )}
      >
        Peta 3D tidak dapat dimuat di perangkat ini. Coba buka di browser lain atau aktifkan akselerasi grafis.
      </div>
    )
  }

  return (
    <div
      ref={wrapRef}
      className={cn(
        "aio-map @container relative w-full overflow-hidden rounded-2xl ring-1 ring-[var(--line)]",
        full ? "h-screen rounded-none" : className,
      )}
    >
      <div ref={boxRef} style={{ position: "absolute", inset: 0 }} />

      {!ready ? (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-brand-900 to-brand-950">
          <div className="flex flex-col items-center gap-3 text-white/80">
            <span className="relative flex h-12 w-12">
              <span className="absolute inset-0 animate-ping rounded-full bg-leaf-300/40" />
              <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20">
                <Box className="h-5 w-5" />
              </span>
            </span>
            <p className="text-xs font-semibold tracking-wide">Menyiapkan peta 3D</p>
          </div>
        </div>
      ) : null}

      {/* Kontrol atas */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
        <div className="aio-glass pointer-events-auto flex rounded-2xl p-1">
          {(
            [
              { v: "wilayah", label: "Wilayah 3D", icon: Box },
              { v: "medan", label: "Medan 3D", icon: Mountain },
              { v: "datar", label: "2D", icon: Square },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setMode(o.v)}
              aria-pressed={mode === o.v}
              className={cn(
                "flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold transition sm:px-3",
                mode === o.v ? "bg-brand-600 text-white shadow" : "text-ink-2 hover:text-ink",
              )}
            >
              <o.icon className="h-3.5 w-3.5" />
              <span className={cn(o.v !== "datar" && "hidden @[480px]:inline")}>{o.label}</span>
            </button>
          ))}
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="aio-glass flex rounded-2xl p-1">
            {(
              [
                { v: "peta", label: "Peta", icon: Layers },
                { v: "satelit", label: "Satelit", icon: Satellite },
              ] as const
            ).map((o) => (
              <button
                key={o.v}
                type="button"
                onClick={() => setBase(o.v)}
                aria-pressed={base === o.v}
                title={o.label}
                className={cn(
                  "flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold transition",
                  base === o.v ? "bg-brand-600 text-white shadow" : "text-ink-2 hover:text-ink",
                )}
              >
                <o.icon className="h-3.5 w-3.5" />
                <span className="hidden @[780px]:inline">{o.label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void startTour()}
            className={cn(
              "flex h-[34px] items-center gap-1.5 rounded-2xl px-3 text-[11.5px] font-bold transition",
              touring ? "bg-brand-600 text-white shadow-lg shadow-brand-900/30" : "aio-glass text-ink-2 hover:text-ink",
            )}
            title={touring ? "Hentikan tur" : "Tur 3D ke setiap unit"}
          >
            <Navigation className={cn("h-3.5 w-3.5", touring && "animate-pulse")} />
            <span className="hidden @[420px]:inline">{touring ? "Hentikan" : "Tur 3D"}</span>
          </button>
          <button
            type="button"
            onClick={() => overview(mode)}
            className="aio-glass flex h-[34px] w-[34px] items-center justify-center rounded-2xl text-ink-2 hover:text-ink"
            title="Kembali ke tampilan awal"
            aria-label="Kembali ke tampilan awal"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFull}
            className="aio-glass hidden h-[34px] w-[34px] items-center justify-center rounded-2xl text-ink-2 hover:text-ink @[420px]:flex"
            title={full ? "Keluar layar penuh" : "Layar penuh"}
            aria-label={full ? "Keluar layar penuh" : "Layar penuh"}
          >
            {full ? <Shrink className="h-3.5 w-3.5" /> : <Expand className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Info wilayah saat disorot */}
      {hover ? (
        <div className="aio-glass pointer-events-none absolute top-14 right-3 w-56 max-w-[calc(100%-1.5rem)] rounded-2xl p-3 text-xs">
          <p className="text-sm font-extrabold text-ink">{hover.name}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div>
              <p className="text-[10px] font-semibold text-ink-3">Unit terpasang</p>
              <p className="font-bold text-ink tabular-nums">
                {hover.units}
                {hover.units ? <span className="font-medium text-ink-3"> ({hover.online} online)</span> : null}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-ink-3">Rata-rata tangkapan</p>
              <p className="font-bold text-ink tabular-nums">{hover.avg !== null ? `${hover.avg} ekor` : "Belum ada data"}</p>
            </div>
          </div>
          <p className="mt-2 text-[10.5px] text-ink-3">
            {hover.last
              ? `${hover.visits} laporan 30 hari, terakhir ${fmtDate(hover.last, "d MMM")}`
              : "Belum ada laporan 30 hari terakhir"}
          </p>
        </div>
      ) : null}

      {/* Legenda */}
      <div className="aio-glass absolute bottom-3 left-3 w-[min(250px,calc(100%-5.5rem))] rounded-2xl p-2.5 @[420px]:p-3">
        <div className="flex rounded-xl bg-[var(--surface-2)] p-0.5">
          {(
            [
              { v: "hama", label: "Tangkapan hama" },
              { v: "unit", label: "Jumlah unit" },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setMetric(o.v)}
              aria-pressed={metric === o.v}
              className={cn(
                "flex-1 rounded-lg px-2 py-1 text-[10.5px] font-bold transition",
                metric === o.v ? "bg-surface text-ink shadow-sm" : "text-ink-3",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className="mt-2 hidden text-[10.5px] font-semibold text-ink-2 @[420px]:block">
          {metric === "hama" ? "Rata-rata serangga per kunjungan, 30 hari" : "Unit terpasang per kabupaten"}
        </p>
        <div className="mt-1.5 h-2.5 w-full rounded-full" style={{ background: `linear-gradient(90deg, ${ramp.join(", ")})` }} />
        <div className="mt-1 flex justify-between text-[10px] font-semibold text-ink-3 tabular-nums">
          {legendTicks.map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </div>
        <div className="mt-2 hidden flex-wrap gap-x-2.5 gap-y-1 border-t border-[var(--line)] pt-2 @[420px]:flex">
          {(["aktif", "maintenance", "offline"] as const).map((s) => (
            <span key={s} className="inline-flex items-center gap-1 text-[10px] font-semibold text-ink-2">
              <span className="h-2 w-2 rounded-full" style={{ background: UNIT_STATUS_META[s].color }} />
              {UNIT_STATUS_META[s].label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ink-2">
            <Compass className="h-2.5 w-2.5" />
            Tinggi pilar = tangkapan terakhir
          </span>
        </div>
      </div>
    </div>
  )
}
