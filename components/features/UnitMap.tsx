"use client"

import { useEffect, useRef } from "react"
import "leaflet/dist/leaflet.css"
import type { Map as LeafletMap, LayerGroup } from "leaflet"
import type { TrapUnit } from "@/lib/types"
import { UNIT_STATUS_META } from "@/lib/constants"
import { useTheme } from "@/lib/theme"

export function UnitMap({
  units,
  selectedId,
  onSelect,
  height = 420,
}: {
  units: TrapUnit[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  height?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const layerRef = useRef<LayerGroup | null>(null)
  const tileRef = useRef<import("leaflet").TileLayer | null>(null)
  const libRef = useRef<typeof import("leaflet") | null>(null)
  const { resolved } = useTheme()
  const onSelectRef = useRef(onSelect)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    let cancelled = false
    void import("leaflet").then((mod) => {
      const L = (mod as unknown as { default?: typeof import("leaflet") }).default ?? (mod as typeof import("leaflet"))
      if (cancelled || !ref.current || mapRef.current) return
      libRef.current = L
      const map = L.map(ref.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([-7.35, 112.4], 8)
      mapRef.current = map
      layerRef.current = L.layerGroup().addTo(map)
      setTimeout(() => map.invalidateSize(), 120)
      window.dispatchEvent(new Event("aio:map-ready"))
    })
    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
      layerRef.current = null
      tileRef.current = null
    }
  }, [])

  useEffect(() => {
    const apply = () => {
      const L = libRef.current
      const map = mapRef.current
      if (!L || !map) return
      tileRef.current?.remove()
      const style = resolved === "dark" ? "dark_all" : "light_all"
      tileRef.current = L.tileLayer(`https://{s}.basemaps.cartocdn.com/${style}/{z}/{x}/{y}{r}.png`, {
        attribution: "© OpenStreetMap © CARTO",
        subdomains: "abcd",
        maxZoom: 19,
      }).addTo(map)
    }
    apply()
    window.addEventListener("aio:map-ready", apply)
    return () => window.removeEventListener("aio:map-ready", apply)
  }, [resolved])

  useEffect(() => {
    const draw = () => {
      const L = libRef.current
      const map = mapRef.current
      const layer = layerRef.current
      if (!L || !map || !layer) return
      layer.clearLayers()
      const pts: [number, number][] = []
      units.forEach((u) => {
        if (!Number.isFinite(u.latitude) || !Number.isFinite(u.longitude)) return
        const meta = UNIT_STATUS_META[u.status]
        const selected = u.id === selectedId
        pts.push([u.latitude, u.longitude])
        if (u.status === "aktif") {
          L.circleMarker([u.latitude, u.longitude], {
            radius: selected ? 22 : 16,
            color: meta.color,
            weight: 0,
            fillColor: meta.color,
            fillOpacity: 0.15,
            interactive: false,
          }).addTo(layer)
        }
        const marker = L.circleMarker([u.latitude, u.longitude], {
          radius: selected ? 10 : 7,
          color: "#ffffff",
          weight: 2.5,
          fillColor: meta.color,
          fillOpacity: 1,
        }).addTo(layer)
        const tip = document.createElement("div")
        const strong = document.createElement("strong")
        strong.textContent = u.code
        const line = document.createElement("div")
        line.textContent = `${u.name}`
        const status = document.createElement("div")
        status.textContent = `${meta.label}, baterai ${u.battery}%`
        tip.append(strong, line, status)
        marker.bindTooltip(tip, { direction: "top", offset: [0, -8] })
        marker.on("click", () => onSelectRef.current?.(u.id))
      })
      if (pts.length) {
        const sel = units.find((u) => u.id === selectedId)
        if (sel) {
          map.flyTo([sel.latitude, sel.longitude], Math.max(map.getZoom(), 11), { duration: 0.8 })
        } else if (pts.length === 1) {
          map.setView(pts[0], 11)
        } else {
          map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 11 })
        }
      }
    }
    draw()
    window.addEventListener("aio:map-ready", draw)
    return () => window.removeEventListener("aio:map-ready", draw)
  }, [units, selectedId])

  return <div ref={ref} style={{ height }} className="relative z-0 w-full overflow-hidden rounded-2xl ring-1 ring-[var(--line)]" />
}
