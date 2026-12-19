"use client"

import { useEffect, useRef, useState } from "react"

const TOKEN = /\d[\d.]*(?:,\d+)?/g

function render(text: string, t: number) {
  if (t >= 1) return text
  return text.replace(TOKEN, (tok) => {
    const [intPart, dec = ""] = tok.split(",")
    const n = Number(`${intPart.replace(/\./g, "")}.${dec || "0"}`)
    if (!Number.isFinite(n)) return tok
    const v = n * t
    return new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: dec.length,
      maximumFractionDigits: dec.length,
      useGrouping: intPart.includes(".") || n >= 10000,
    }).format(dec.length ? v : Math.round(v))
  })
}

/** Menganimasikan setiap angka di dalam teks dari nol ke nilai akhirnya. */
export function CountUp({ value, duration = 900 }: { value: string | number, duration?: number }) {
  const text = typeof value === "number" ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value) : value
  const [t, setT] = useState(1)
  const last = useRef<string | null>(null)

  useEffect(() => {
    if (last.current === text) return
    const first = last.current === null
    last.current = text
    if (!/\d/.test(text)) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const from = first ? 0 : 0.6
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / (first ? duration : duration * 0.6))
      const eased = 1 - Math.pow(1 - p, 3)
      setT(from + (1 - from) * eased)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [text, duration])

  return (
    <span aria-label={text}>
      <span aria-hidden>{render(text, t)}</span>
    </span>
  )
}
