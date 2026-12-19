"use client"

import { useCallback, useEffect, useSyncExternalStore } from "react"
import type { RealtimeChannel } from "@supabase/supabase-js"
import type { ActivityAction, TableMap, TableName } from "./types"
import { getSupabase, isSupabaseConfigured } from "./supabase"
import { buildSeed } from "./seed"
import { ENTITY_LABEL } from "./constants"
import { uid } from "./utils"

type Status = "idle" | "loading" | "ready" | "error"

interface TableState<T> {
  rows: T[]
  status: Status
  error: string | null
}

const EMPTY: TableState<never> = { rows: [], status: "idle", error: null }
const states = new Map<TableName, TableState<unknown>>()
const listeners = new Map<TableName, Set<() => void>>()
const channels = new Map<TableName, RealtimeChannel>()

const LS_PREFIX = "aio-ops-v4:"
const LS_SEEDED = `${LS_PREFIX}seeded`

export const ALL_TABLES: TableName[] = [
  "profiles",
  "meetings",
  "events",
  "tasks",
  "inventory_items",
  "inventory_loans",
  "trap_units",
  "field_reports",
  "partners",
  "documents",
  "purchases",
  "activity_log",
]

let actorId: string | null = null

export function setActor(id: string | null) {
  actorId = id
}

export function getActor() {
  return actorId
}

function getState<K extends TableName>(name: K): TableState<TableMap[K]> {
  return (states.get(name) as TableState<TableMap[K]> | undefined) ?? (EMPTY as TableState<TableMap[K]>)
}

function setState<K extends TableName>(name: K, next: TableState<TableMap[K]>) {
  states.set(name, next as TableState<unknown>)
  listeners.get(name)?.forEach((fn) => fn())
}

function patchRows<K extends TableName>(name: K, fn: (rows: TableMap[K][]) => TableMap[K][]) {
  const cur = getState(name)
  setState(name, { ...cur, rows: fn(cur.rows) })
}

/* Local demo storage */

function ensureSeeded() {
  if (typeof window === "undefined") return
  if (window.localStorage.getItem(LS_SEEDED)) return
  const seed = buildSeed()
  ALL_TABLES.forEach((t) => {
    window.localStorage.setItem(LS_PREFIX + t, JSON.stringify(seed[t]))
  })
  window.localStorage.setItem(LS_SEEDED, new Date().toISOString())
}

function localRead<K extends TableName>(name: K): TableMap[K][] {
  ensureSeeded()
  try {
    const raw = window.localStorage.getItem(LS_PREFIX + name)
    return raw ? (JSON.parse(raw) as TableMap[K][]) : []
  } catch {
    return []
  }
}

function localWrite<K extends TableName>(name: K, rows: TableMap[K][]) {
  try {
    window.localStorage.setItem(LS_PREFIX + name, JSON.stringify(rows))
  } catch {
    // penyimpanan penuh atau diblokir browser
  }
}

/* Errors */

export function friendlyError(err: unknown): string {
  const msg = typeof err === "object" && err !== null && "message" in err ? String((err as { message: unknown }).message) : String(err)
  if (/row-level security|permission denied|42501/i.test(msg)) {
    return "Kamu belum punya izin untuk melakukan aksi ini. Minta admin mengatur peranmu."
  }
  if (/relation .* does not exist|Could not find the table/i.test(msg)) {
    return "Tabel database belum dibuat. Jalankan file supabase/schema.sql di SQL Editor Supabase."
  }
  if (/Failed to fetch|NetworkError/i.test(msg)) {
    return "Koneksi ke server terputus. Periksa internet lalu coba lagi."
  }
  return msg || "Terjadi kesalahan yang tidak diketahui"
}

/* Loading */

function subscribeRealtime<K extends TableName>(name: K) {
  if (!isSupabaseConfigured || channels.has(name)) return
  const sb = getSupabase()
  const channel = sb
    .channel(`rt-${name}`)
    .on("postgres_changes", { event: "*", schema: "public", table: name }, (payload) => {
      if (payload.eventType === "DELETE") {
        const oldId = (payload.old as { id?: string }).id
        if (oldId) patchRows(name, (rows) => rows.filter((r) => (r as { id: string }).id !== oldId))
        return
      }
      const row = payload.new as TableMap[K]
      const rowId = (row as { id: string }).id
      patchRows(name, (rows) => {
        const exists = rows.some((r) => (r as { id: string }).id === rowId)
        return exists ? rows.map((r) => ((r as { id: string }).id === rowId ? row : r)) : [...rows, row]
      })
    })
    .subscribe()
  channels.set(name, channel)
}

export async function loadTable<K extends TableName>(name: K, force = false) {
  const cur = getState(name)
  if (!force && (cur.status === "loading" || cur.status === "ready")) return
  setState(name, { ...cur, status: "loading", error: null })
  try {
    let rows: TableMap[K][]
    if (isSupabaseConfigured) {
      const { data, error } = await getSupabase().from(name).select("*").order("created_at", { ascending: true })
      if (error) throw error
      rows = (data ?? []) as TableMap[K][]
      subscribeRealtime(name)
    } else {
      rows = localRead(name)
    }
    setState(name, { rows, status: "ready", error: null })
  } catch (err) {
    setState(name, { rows: cur.rows, status: "error", error: friendlyError(err) })
  }
}

export function useTable<K extends TableName>(name: K, enabled = true) {
  const subscribe = useCallback(
    (cb: () => void) => {
      let set = listeners.get(name)
      if (!set) {
        set = new Set()
        listeners.set(name, set)
      }
      set.add(cb)
      return () => {
        set.delete(cb)
      }
    },
    [name],
  )
  const state = useSyncExternalStore(
    subscribe,
    () => getState(name),
    () => EMPTY as TableState<TableMap[K]>,
  )
  useEffect(() => {
    if (enabled) void loadTable(name)
  }, [name, enabled])
  return {
    rows: state.rows,
    loading: state.status === "idle" || (state.status === "loading" && state.rows.length === 0),
    error: state.error,
    reload: () => loadTable(name, true),
  }
}

/* Activity log */

const VERB: Record<ActivityAction, string> = {
  create: "menambahkan",
  update: "memperbarui",
  delete: "menghapus",
}

export async function logActivity(action: ActivityAction, entity: TableName, label: string, message?: string) {
  await loadTable("activity_log")
  const row: TableMap["activity_log"] = {
    id: uid(),
    actor_id: actorId,
    action,
    entity,
    entity_label: label,
    message: message ?? `${VERB[action]} ${ENTITY_LABEL[entity].toLowerCase()} "${label}"`,
    created_at: new Date().toISOString(),
  }
  patchRows("activity_log", (rows) => [...rows, row])
  try {
    if (isSupabaseConfigured) {
      const { error } = await getSupabase().from("activity_log").insert(row)
      if (error) throw error
    } else {
      localWrite("activity_log", getState("activity_log").rows)
    }
  } catch {
    // log aktivitas bersifat pelengkap, kegagalan tidak menghentikan aksi utama
  }
}

interface MutateOpts {
  label?: string
  message?: string
  silent?: boolean
}

type InsertInput<K extends TableName> = Omit<TableMap[K], "id" | "created_at"> & {
  id?: string
  created_at?: string
}

export async function insertRow<K extends TableName>(name: K, data: InsertInput<K>, opts: MutateOpts = {}) {
  await loadTable(name)
  const row = { id: uid(), created_at: new Date().toISOString(), ...data } as TableMap[K]
  const before = getState(name).rows
  patchRows(name, (rows) => [...rows, row])
  try {
    if (isSupabaseConfigured) {
      const { data: saved, error } = await getSupabase().from(name).insert(row).select().single()
      if (error) throw error
      patchRows(name, (rows) => rows.map((r) => ((r as { id: string }).id === (row as { id: string }).id ? (saved as TableMap[K]) : r)))
    } else {
      localWrite(name, getState(name).rows)
    }
  } catch (err) {
    setState(name, { ...getState(name), rows: before })
    throw new Error(friendlyError(err))
  }
  if (!opts.silent && name !== "activity_log") {
    void logActivity("create", name, opts.label ?? "", opts.message)
  }
  return row
}

/** Menyimpan banyak baris sekaligus (misalnya impor CSV) dengan satu catatan aktivitas. */
export async function insertRows<K extends TableName>(name: K, data: InsertInput<K>[], opts: MutateOpts = {}) {
  await loadTable(name)
  const now = Date.now()
  const rows = data.map((d, i) => ({ id: uid(), created_at: new Date(now + i).toISOString(), ...d }) as TableMap[K])
  const before = getState(name).rows
  patchRows(name, (cur) => [...cur, ...rows])
  try {
    if (isSupabaseConfigured) {
      const { data: saved, error } = await getSupabase().from(name).insert(rows).select()
      if (error) throw error
      const ids = new Set(rows.map((r) => (r as { id: string }).id))
      patchRows(name, (cur) => [...cur.filter((r) => !ids.has((r as { id: string }).id)), ...((saved ?? []) as TableMap[K][])])
    } else {
      localWrite(name, getState(name).rows)
    }
  } catch (err) {
    setState(name, { ...getState(name), rows: before })
    throw new Error(friendlyError(err))
  }
  if (!opts.silent && name !== "activity_log" && rows.length) {
    void logActivity("create", name, opts.label ?? `${rows.length} data`, opts.message)
  }
  return rows
}

/** Menghapus banyak baris berdasarkan id, tanpa catatan aktivitas per baris. */
export async function deleteRowsByIds<K extends TableName>(name: K, ids: string[]): Promise<number> {
  await loadTable(name)
  const set = new Set(ids)
  const before = getState(name).rows
  const present = before.filter((r) => set.has((r as { id: string }).id)).map((r) => (r as { id: string }).id)
  if (!present.length) return 0
  patchRows(name, (rows) => rows.filter((r) => !set.has((r as { id: string }).id)))
  try {
    if (isSupabaseConfigured) {
      const chunks = Array.from({ length: Math.ceil(present.length / 100) }, (_, i) => present.slice(i * 100, i * 100 + 100))
      for (const chunk of chunks) {
        const { error } = await getSupabase().from(name).delete().in("id", chunk)
        if (error) throw error
      }
    } else {
      localWrite(name, getState(name).rows)
    }
  } catch (err) {
    setState(name, { ...getState(name), rows: before })
    throw new Error(friendlyError(err))
  }
  return present.length
}

export async function updateRow<K extends TableName>(name: K, id: string, patch: Partial<TableMap[K]>, opts: MutateOpts = {}) {
  await loadTable(name)
  const before = getState(name).rows
  patchRows(name, (rows) => rows.map((r) => ((r as { id: string }).id === id ? { ...r, ...patch } : r)))
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await getSupabase()
        .from(name)
        .update(patch as never)
        .eq("id", id)
        .select("id")
      if (error) throw error
      if (!data || data.length === 0) throw new Error("permission denied")
    } else {
      localWrite(name, getState(name).rows)
    }
  } catch (err) {
    setState(name, { ...getState(name), rows: before })
    throw new Error(friendlyError(err))
  }
  if (!opts.silent) {
    void logActivity("update", name, opts.label ?? "", opts.message)
  }
}

export async function deleteRow<K extends TableName>(name: K, id: string, opts: MutateOpts = {}) {
  await loadTable(name)
  const before = getState(name).rows
  patchRows(name, (rows) => rows.filter((r) => (r as { id: string }).id !== id))
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await getSupabase().from(name).delete().eq("id", id).select("id")
      if (error) throw error
      if (!data || data.length === 0) throw new Error("permission denied")
    } else {
      localWrite(name, getState(name).rows)
    }
  } catch (err) {
    setState(name, { ...getState(name), rows: before })
    throw new Error(friendlyError(err))
  }
  if (!opts.silent) {
    void logActivity("delete", name, opts.label ?? "", opts.message)
  }
}

/* Utilities for settings */

export async function exportAllData() {
  await Promise.all(ALL_TABLES.map((t) => loadTable(t)))
  const out: Record<string, unknown[]> = {}
  ALL_TABLES.forEach((t) => {
    out[t] = getState(t).rows
  })
  return out
}

export function resetDemoData() {
  if (isSupabaseConfigured || typeof window === "undefined") return
  ALL_TABLES.forEach((t) => window.localStorage.removeItem(LS_PREFIX + t))
  window.localStorage.removeItem(LS_SEEDED)
  ALL_TABLES.forEach((t) => {
    states.delete(t)
    void loadTable(t, true)
  })
}

export function getRows<K extends TableName>(name: K): TableMap[K][] {
  return getState(name).rows
}

export function getTableError(name: TableName): string | null {
  return getState(name).error
}

export function clearCache() {
  ALL_TABLES.forEach((t) => states.delete(t))
}
