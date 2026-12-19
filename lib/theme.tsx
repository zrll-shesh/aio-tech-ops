"use client"

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"

export type ThemeChoice = "light" | "dark" | "system"

const KEY = "aio-theme"

interface ThemeCtx {
  theme: ThemeChoice
  resolved: "light" | "dark"
  setTheme: (t: ThemeChoice) => void
}

const Ctx = createContext<ThemeCtx>({ theme: "light", resolved: "light", setTheme: () => {} })

export function useTheme() {
  return useContext(Ctx)
}

function resolve(t: ThemeChoice): "light" | "dark" {
  if (t === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  }
  return t
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>("light")
  const [resolved, setResolved] = useState<"light" | "dark">("light")

  useEffect(() => {
    let stored: ThemeChoice = "light"
    try {
      const raw = window.localStorage.getItem(KEY)
      if (raw === "light" || raw === "dark" || raw === "system") stored = raw
    } catch {
      stored = "light"
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThemeState(stored)
    setResolved(resolve(stored))
  }, [])

  useEffect(() => {
    if (theme !== "system") return
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => {
      const r = resolve("system")
      setResolved(r)
      document.documentElement.classList.toggle("dark", r === "dark")
    }
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [theme])

  const setTheme = useCallback((t: ThemeChoice) => {
    setThemeState(t)
    const r = resolve(t)
    setResolved(r)
    document.documentElement.classList.toggle("dark", r === "dark")
    try {
      window.localStorage.setItem(KEY, t)
    } catch {
      // abaikan
    }
  }, [])

  return <Ctx.Provider value={{ theme, resolved, setTheme }}>{children}</Ctx.Provider>
}

export const themeInitScript = `
(function () {
  try {
    var t = localStorage.getItem("${KEY}") || "light"
    var dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
    if (dark) document.documentElement.classList.add("dark")
    var seen = sessionStorage.getItem("aio-intro-seen")
    document.documentElement.dataset.intro = seen ? "done" : "play"
    if (localStorage.getItem("aio-lang") === "en") {
      document.documentElement.lang = "en"
      document.documentElement.dataset.lang = "en"
      setTimeout(function () { document.documentElement.dataset.i18n = "ready" }, 2500)
    }
  } catch (e) {}
})()
`
