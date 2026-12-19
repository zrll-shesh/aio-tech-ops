"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { CornerDownLeft, FileText, Handshake, Package, ScanLine, Search, ShoppingCart, SquareKanban, type LucideIcon } from "lucide-react"
import { NAV_FLAT } from "@/lib/nav"
import { useTable } from "@/lib/store"
import { cn } from "@/lib/utils"

interface Result {
  id: string
  group: string
  label: string
  sub: string
  href: string
  icon: LucideIcon
}

export function CommandPalette({ open, onClose }: { open: boolean, onClose: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
  }, [])
  const meetings = useTable("meetings")
  const tasks = useTable("tasks")
  const items = useTable("inventory_items")
  const units = useTable("trap_units")
  const partners = useTable("partners")
  const purchases = useTable("purchases")

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase()
    const match = (s: string) => s.toLowerCase().includes(term)
    const pages: Result[] = NAV_FLAT.filter((n) => !term || match(n.label) || match(n.desc)).map((n) => ({
      id: n.href,
      group: "Halaman",
      label: n.label,
      sub: n.desc,
      href: n.href,
      icon: n.icon,
    }))
    if (!term) return pages
    const data: Result[] = [
      ...meetings.rows
        .filter((m) => match(m.title))
        .map((m) => ({ id: m.id, group: "Notulensi", label: m.title, sub: m.date, href: `/notulensi/${m.id}`, icon: FileText })),
      ...tasks.rows
        .filter((t) => match(t.title))
        .map((t) => ({ id: t.id, group: "Tugas", label: t.title, sub: t.due_date ?? "", href: `/tugas?open=${t.id}`, icon: SquareKanban })),
      ...items.rows
        .filter((i) => match(i.name) || match(i.code))
        .map((i) => ({ id: i.id, group: "Inventaris", label: i.name, sub: i.code, href: `/inventaris?item=${i.id}`, icon: Package })),
      ...units.rows
        .filter((u) => match(u.name) || match(u.code) || match(u.location_name))
        .map((u) => ({
          id: u.id,
          group: "Unit Perangkap",
          label: `${u.code} ${u.name}`,
          sub: u.location_name,
          href: `/perangkat?unit=${u.id}`,
          icon: ScanLine,
        })),
      ...partners.rows
        .filter((p) => match(p.name) || match(p.location))
        .map((p) => ({ id: p.id, group: "Mitra", label: p.name, sub: p.location, href: `/mitra?open=${p.id}`, icon: Handshake })),
      ...purchases.rows
        .filter((p) => match(p.item_name) || match(p.vendor))
        .map((p) => ({
          id: p.id,
          group: "Pengadaan",
          label: p.item_name,
          sub: p.budget_source,
          href: `/pengadaan?open=${p.id}`,
          icon: ShoppingCart,
        })),
    ]
    return [...pages, ...data].slice(0, 30)
  }, [q, meetings.rows, tasks.rows, items.rows, units.rows, partners.rows, purchases.rows])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => inputRef.current?.focus(), 50)
    return () => window.clearTimeout(t)
  }, [open])

  const go = (r: Result | undefined) => {
    if (!r) return
    router.push(r.href)
    onClose()
    setQ("")
    setActive(0)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((a) => Math.min(results.length - 1, a + 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === "Enter") {
      e.preventDefault()
      go(results[active])
    } else if (e.key === "Escape") {
      onClose()
    }
  }

  if (!mounted) return null

  let lastGroup = ""

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div
            className="absolute inset-0 bg-brand-950/40 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl"
            onKeyDown={onKeyDown}
          >
            <div className="flex items-center gap-3 border-b border-line px-5">
              <Search className="h-5 w-5 text-ink-3" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setActive(0)
                }}
                placeholder="Cari halaman, notulensi, tugas, barang, unit, atau mitra"
                className="h-14 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
              />
              <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[10px] font-semibold text-ink-3">ESC</kbd>
            </div>
            <div className="scroll-thin max-h-[52vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-ink-3">Tidak ada hasil untuk “{q}”</p>
              ) : (
                results.map((r, i) => {
                  const header = r.group !== lastGroup ? r.group : null
                  lastGroup = r.group
                  const Icon = r.icon
                  return (
                    <div key={`${r.group}-${r.id}`}>
                      {header ? (
                        <p className="px-3 pt-3 pb-1 text-[10px] font-bold tracking-[0.16em] text-ink-3 uppercase">{header}</p>
                      ) : null}
                      <button
                        type="button"
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(r)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition",
                          active === i ? "bg-brand-50 dark:bg-brand-900/50" : "",
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg",
                            active === i ? "bg-brand-700 text-white" : "bg-surface-2 text-ink-2",
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{r.label}</p>
                          {r.sub ? <p className="truncate text-xs text-ink-3">{r.sub}</p> : null}
                        </div>
                        {active === i ? <CornerDownLeft className="h-4 w-4 text-ink-3" /> : null}
                      </button>
                    </div>
                  )
                })
              )}
            </div>
            <div className="flex items-center gap-4 border-t border-line bg-surface-2 px-5 py-2.5 text-[11px] text-ink-3">
              <span>Panah atas dan bawah untuk memilih</span>
              <span>Enter untuk membuka</span>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}
