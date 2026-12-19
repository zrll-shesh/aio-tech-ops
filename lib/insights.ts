"use client"

import { useMemo } from "react"
import { addDays, format, startOfDay, subDays } from "date-fns"
import { id as localeId } from "date-fns/locale/id"
import type { FieldReport, InventoryItem, InventoryLoan, Task, TrapUnit } from "./types"
import { useTable } from "./store"
import { daysUntil, fmtRelative, parseDate, todayISO } from "./utils"
import type { Tone } from "./constants"

export function activeLoans(loans: InventoryLoan[]) {
  return loans.filter((l) => !l.returned_at)
}

export function borrowedQty(itemId: string, loans: InventoryLoan[]) {
  return activeLoans(loans)
    .filter((l) => l.item_id === itemId)
    .reduce((s, l) => s + l.quantity, 0)
}

export function availableQty(item: InventoryItem, loans: InventoryLoan[]) {
  const unusable = item.condition === "rusak" ? item.quantity : 0
  return Math.max(0, item.quantity - borrowedQty(item.id, loans) - unusable)
}

export function inventoryStatus(items: InventoryItem[], loans: InventoryLoan[]) {
  let dipinjam = 0
  let perawatan = 0
  let total = 0
  items.forEach((it) => {
    const b = Math.min(it.quantity, borrowedQty(it.id, loans))
    total += it.quantity
    dipinjam += b
    if (it.condition !== "baik") perawatan += Math.max(0, it.quantity - b)
  })
  const tersedia = Math.max(0, total - dipinjam - perawatan)
  return { total, tersedia, dipinjam, perawatan }
}

export function isLowStock(item: InventoryItem, loans: InventoryLoan[]) {
  return availableQty(item, loans) <= item.min_stock
}

export function isOverdueTask(t: Task) {
  if (t.status === "done" || !t.due_date) return false
  const n = daysUntil(t.due_date)
  return n !== null && n < 0
}

export function isOverdueLoan(l: InventoryLoan) {
  if (l.returned_at) return false
  const n = daysUntil(l.due_date)
  return n !== null && n < 0
}

export function serviceDue(u: TrapUnit, withinDays = 3) {
  if (u.status === "gudang" || !u.next_service_at) return false
  const n = daysUntil(u.next_service_at)
  return n !== null && n <= withinDays
}

export interface Bucket {
  key: string
  label: string
  range: string
  start: Date
  end: Date
}

export function buildBuckets(rangeDays: number, sizeOverride?: number): Bucket[] {
  const today = startOfDay(new Date())
  const size = sizeOverride ?? (rangeDays <= 7 ? 1 : rangeDays <= 30 ? 3 : 7)
  const count = Math.ceil(rangeDays / size)
  return Array.from({ length: count }, (_, i) => {
    const end = subDays(today, (count - 1 - i) * size)
    const start = subDays(end, size - 1)
    return {
      key: format(end, "yyyy-MM-dd"),
      label: size === 1 && rangeDays <= 7 ? format(end, "EEE", { locale: localeId }) : format(end, "d MMM", { locale: localeId }),
      range:
        size === 1
          ? format(end, "EEEE, d MMMM yyyy", { locale: localeId })
          : `${format(start, start.getMonth() === end.getMonth() ? "d" : "d MMM", { locale: localeId })} sampai ${format(end, "d MMM yyyy", { locale: localeId })}`,
      start,
      end: addDays(end, 1),
    }
  })
}

export function countInBuckets<T>(rows: T[], getDate: (r: T) => string | null | undefined, buckets: Bucket[], getValue?: (r: T) => number) {
  return buckets.map((b) =>
    rows.reduce((s, r) => {
      const d = parseDate(getDate(r) ?? null)
      if (!d) return s
      return d >= b.start && d < b.end ? s + (getValue ? getValue(r) : 1) : s
    }, 0),
  )
}

export function trendDelta(series: number[]): number {
  if (series.length < 2) return 0
  const half = Math.floor(series.length / 2)
  const a = series.slice(0, half).reduce((s, v) => s + v, 0)
  const b = series.slice(half).reduce((s, v) => s + v, 0)
  if (a === 0) return b > 0 ? 100 : 0
  return Math.round(((b - a) / a) * 100)
}

export function avgPest(reports: FieldReport[]) {
  if (!reports.length) return 0
  return Math.round(reports.reduce((s, r) => s + r.pest_count, 0) / reports.length)
}

export interface Alert {
  id: string
  tone: Tone
  title: string
  desc: string
  href: string
}

export function useAlerts(): { alerts: Alert[], loading: boolean } {
  const tasks = useTable("tasks")
  const items = useTable("inventory_items")
  const loans = useTable("inventory_loans")
  const units = useTable("trap_units")
  const events = useTable("events")
  const purchases = useTable("purchases")

  const alerts = useMemo(() => {
    const list: Alert[] = []
    const overdue = tasks.rows.filter(isOverdueTask)
    if (overdue.length) {
      list.push({
        id: "task-overdue",
        tone: "red",
        title: `${overdue.length} tugas melewati tenggat`,
        desc: overdue
          .slice(0, 2)
          .map((t) => t.title)
          .join(", "),
        href: "/tugas",
      })
    }
    const offline = units.rows.filter((u) => u.status === "offline")
    if (offline.length) {
      list.push({
        id: "unit-offline",
        tone: "red",
        title: `${offline.length} unit perangkap offline`,
        desc: offline.map((u) => `${u.code} di ${u.location_name}`).join(", "),
        href: "/perangkat",
      })
    }
    const silent = units.rows.filter((u) => u.status === "aktif" && unitSignal(u).tone === "red")
    if (silent.length) {
      list.push({
        id: "unit-silent",
        tone: "red",
        title: `${silent.length} unit tidak mengirim data`,
        desc: `${silent.map((u) => u.code).join(", ")} tanpa sinyal lebih dari 24 jam`,
        href: "/perangkat",
      })
    }
    const due = units.rows.filter((u) => serviceDue(u, 3))
    if (due.length) {
      list.push({
        id: "unit-service",
        tone: "amber",
        title: `${due.length} unit perlu dirawat dalam 3 hari`,
        desc: due.map((u) => u.code).join(", "),
        href: "/perangkat",
      })
    }
    const low = items.rows.filter((i) => isLowStock(i, loans.rows))
    if (low.length) {
      list.push({
        id: "stock-low",
        tone: "amber",
        title: `${low.length} barang stoknya menipis`,
        desc: low
          .slice(0, 3)
          .map((i) => i.name)
          .join(", "),
        href: "/inventaris",
      })
    }
    const lateLoans = loans.rows.filter(isOverdueLoan)
    if (lateLoans.length) {
      list.push({
        id: "loan-late",
        tone: "amber",
        title: `${lateLoans.length} peminjaman belum dikembalikan`,
        desc: "Sudah lewat dari tanggal pengembalian",
        href: "/inventaris?tab=peminjaman",
      })
    }
    const pendingBuy = purchases.rows.filter((p) => p.status === "diajukan")
    if (pendingBuy.length) {
      const value = pendingBuy.reduce((s, p) => s + p.quantity * p.unit_price, 0)
      list.push({
        id: "purchase-pending",
        tone: "amber",
        title: `${pendingBuy.length} pengajuan pembelian menunggu keputusan`,
        desc: `Total ${new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value)}`,
        href: "/pengadaan?status=diajukan",
      })
    }
    const today = todayISO()
    const todayEvents = events.rows.filter((e) => e.date === today)
    if (todayEvents.length) {
      list.push({
        id: "events-today",
        tone: "green",
        title: `${todayEvents.length} agenda hari ini`,
        desc: todayEvents
          .map((e) => `${e.start_time} ${e.title}`)
          .slice(0, 2)
          .join(", "),
        href: "/jadwal",
      })
    }
    return list
  }, [tasks.rows, items.rows, loans.rows, units.rows, events.rows, purchases.rows])

  return { alerts, loading: tasks.loading || items.loading || units.loading }
}

export interface Signal {
  label: string
  short: string
  tone: Tone
  online: boolean
}

/** Status sinyal unit berdasarkan waktu terakhir alat mengirim data. */
export function unitSignal(u: TrapUnit): Signal {
  if (u.status === "gudang") return { label: "Di gudang", short: "Gudang", tone: "slate", online: false }
  if (!u.last_seen_at) return { label: "Belum pernah mengirim data", short: "Belum ada data", tone: "slate", online: false }
  const d = parseDate(u.last_seen_at)
  if (!d) return { label: "Belum pernah mengirim data", short: "Belum ada data", tone: "slate", online: false }
  const hours = (Date.now() - d.getTime()) / 3600000
  const rel = fmtRelative(u.last_seen_at)
  if (hours < 2) return { label: `Online, data terakhir ${rel}`, short: "Online", tone: "green", online: true }
  if (hours < 24) return { label: `Data terakhir ${rel}`, short: rel, tone: "amber", online: false }
  return { label: `Tidak ada sinyal sejak ${rel}`, short: "Tanpa sinyal", tone: "red", online: false }
}
