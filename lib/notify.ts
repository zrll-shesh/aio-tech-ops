"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import { useAlerts, type Alert } from "./insights"
import { todayISO } from "./utils"

const PREF_KEY = "aio-ops:notif"
const DIGEST_KEY = "aio-ops:notif-digest"
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function notifSupported() {
  return typeof window !== "undefined" && "Notification" in window
}

function readPref(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) === "1"
  } catch {
    return false
  }
}

export type NotifState = "unsupported" | "denied" | "off" | "on"

function snapshot(): NotifState {
  if (!notifSupported()) return "unsupported"
  if (Notification.permission === "denied") return "denied"
  return readPref() && Notification.permission === "granted" ? "on" : "off"
}

export function useNotifState(): NotifState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      window.addEventListener("storage", cb)
      return () => {
        listeners.delete(cb)
        window.removeEventListener("storage", cb)
      }
    },
    snapshot,
    () => "off",
  )
}

export async function enableNotifications(): Promise<NotifState> {
  if (!notifSupported()) return "unsupported"
  const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission()
  try {
    localStorage.setItem(PREF_KEY, perm === "granted" ? "1" : "0")
    localStorage.removeItem(DIGEST_KEY)
  } catch {
    /* penyimpanan tidak tersedia */
  }
  emit()
  return snapshot()
}

export function disableNotifications() {
  try {
    localStorage.setItem(PREF_KEY, "0")
  } catch {
    /* penyimpanan tidak tersedia */
  }
  emit()
}

export async function showNotification(title: string, body: string, url = "/dashboard", tag?: string) {
  if (snapshot() !== "on") return
  const options: NotificationOptions = { body, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag, data: { url } }
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (reg) {
      await reg.showNotification(title, options)
      return
    }
  } catch {
    /* lanjut ke Notification biasa */
  }
  try {
    const n = new Notification(title, options)
    n.onclick = () => {
      window.focus()
      window.location.href = url
    }
  } catch {
    /* beberapa browser HP hanya mengizinkan lewat service worker */
  }
}

/** Ringkasan harian sekali per hari, ditambah notifikasi untuk peringatan merah baru selama aplikasi terbuka. */
export function useNotificationDigest(enabled: boolean) {
  const { alerts, loading } = useAlerts()
  const state = useNotifState()
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!enabled || loading || state !== "on") return
    const today = todayISO()
    let last: string | null = null
    try {
      last = localStorage.getItem(DIGEST_KEY)
    } catch {
      last = today
    }
    if (last !== today && alerts.length) {
      const top = alerts.slice(0, 3).map((a) => a.title)
      void showNotification(
        `${alerts.length} hal perlu perhatian hari ini`,
        top.join("\n") + (alerts.length > 3 ? `\ndan ${alerts.length - 3} lainnya` : ""),
        "/dashboard",
        "aio-digest",
      )
      try {
        localStorage.setItem(DIGEST_KEY, today)
      } catch {
        /* penyimpanan tidak tersedia */
      }
    }

    const ids = new Set(alerts.map((a) => a.id + a.title))
    if (seen.current) {
      const fresh: Alert[] = alerts.filter((a) => a.tone === "red" && !seen.current?.has(a.id + a.title))
      fresh.slice(0, 2).forEach((a) => void showNotification(a.title, a.desc, a.href, a.id))
    }
    seen.current = ids
  }, [alerts, loading, state, enabled])
}
