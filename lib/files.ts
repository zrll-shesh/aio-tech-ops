"use client"

import { useEffect, useState } from "react"
import { getSupabase, isSupabaseConfigured } from "./supabase"
import { uid } from "./utils"

/**
 * Penyimpanan file.
 * Mode Supabase: file masuk ke bucket privat "aio-files" dan dibuka lewat tautan bertanda tangan.
 * Mode Demo: file disimpan di IndexedDB browser ini, jadi tetap ada setelah halaman dimuat ulang.
 * Setiap file dirujuk dengan teks "sb:path" atau "idb:id" yang disimpan di database.
 */

const BUCKET = "aio-files"
const DB_NAME = "aio-ops-files"
const STORE = "files"
export const MAX_FILE_MB = 10

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error("IndexedDB tidak tersedia"))
  })
}

async function idbRun<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error("Gagal mengakses penyimpanan browser"))
  })
}

export function fmtBytes(n: number | null | undefined): string {
  if (!n) return "0 KB"
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`
}

function safeName(name: string) {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
  return base.slice(-80) || "file"
}

/** Memperkecil foto sebelum diunggah agar hemat kuota dan cepat dibuka di lapangan. */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)
    const canvas = document.createElement("canvas")
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext("2d")
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, w, h)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

export async function uploadFile(file: Blob, folder: "dokumen" | "lapangan", name: string): Promise<string> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    throw new Error(`Ukuran file maksimal ${MAX_FILE_MB} MB`)
  }
  if (isSupabaseConfigured) {
    const month = new Date().toISOString().slice(0, 7)
    const path = `${folder}/${month}/${uid()}-${safeName(name)}`
    const { error } = await getSupabase()
      .storage.from(BUCKET)
      .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false })
    if (error) {
      if (/bucket not found/i.test(error.message))
        throw new Error("Penyimpanan file belum dibuat. Jalankan ulang supabase/schema.sql terbaru.")
      throw new Error(error.message)
    }
    return `sb:${path}`
  }
  const id = uid()
  await idbRun("readwrite", (s) => s.put(file, id))
  return `idb:${id}`
}

const urlCache = new Map<string, { url: string, expires: number }>()

export async function resolveFileUrl(ref: string | null | undefined): Promise<string | null> {
  if (!ref) return null
  if (/^https?:\/\//i.test(ref) || ref.startsWith("data:") || ref.startsWith("blob:")) return ref
  const cached = urlCache.get(ref)
  if (cached && cached.expires > Date.now()) return cached.url
  if (ref.startsWith("idb:")) {
    const blob = await idbRun<Blob | undefined>("readonly", (s) => s.get(ref.slice(4)) as IDBRequest<Blob | undefined>)
    if (!blob) return null
    const url = URL.createObjectURL(blob)
    urlCache.set(ref, { url, expires: Number.MAX_SAFE_INTEGER })
    return url
  }
  if (ref.startsWith("sb:") && isSupabaseConfigured) {
    const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUrl(ref.slice(3), 3600)
    if (error || !data) return null
    urlCache.set(ref, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 })
    return data.signedUrl
  }
  return null
}

export async function deleteFile(ref: string | null | undefined) {
  if (!ref) return
  try {
    if (ref.startsWith("idb:")) {
      await idbRun("readwrite", (s) => s.delete(ref.slice(4)))
    } else if (ref.startsWith("sb:") && isSupabaseConfigured) {
      await getSupabase()
        .storage.from(BUCKET)
        .remove([ref.slice(3)])
    }
    urlCache.delete(ref)
  } catch {
    // file yang gagal dihapus tidak menghentikan aksi utama
  }
}

/** Mengubah rujukan file menjadi URL yang bisa ditampilkan. */
export function useFileUrl(ref: string | null | undefined) {
  const [state, setState] = useState<{ ref: string | null | undefined, url: string | null, loading: boolean }>({
    ref,
    url: null,
    loading: !!ref,
  })
  useEffect(() => {
    let alive = true
    if (!ref) return
    resolveFileUrl(ref)
      .then((url) => {
        if (alive) setState({ ref, url, loading: false })
      })
      .catch(() => {
        if (alive) setState({ ref, url: null, loading: false })
      })
    return () => {
      alive = false
    }
  }, [ref])
  if (state.ref !== ref) return { url: null, loading: !!ref }
  return { url: state.url, loading: state.loading }
}
