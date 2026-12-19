"use client"

import { useSyncExternalStore } from "react"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener("appinstalled", () => {
    installed = true
    deferred = null
    emit()
  })
}

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return
  if (process.env.NODE_ENV !== "production") return
  const go = () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* service worker gagal didaftarkan, web tetap berjalan normal */
    })
  }
  if (document.readyState === "complete") go()
  else window.addEventListener("load", go, { once: true })
}

export type InstallState = "installed" | "available" | "ios" | "unavailable"

function standalone() {
  if (typeof window === "undefined") return false
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function snapshot(): InstallState {
  if (installed || standalone()) return "installed"
  if (deferred) return "available"
  const ua = navigator.userAgent
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios"
  return "unavailable"
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    snapshot,
    () => "unavailable",
  )
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const ev = deferred
  await ev.prompt()
  const choice = await ev.userChoice
  deferred = null
  emit()
  return choice.outcome === "accepted"
}
