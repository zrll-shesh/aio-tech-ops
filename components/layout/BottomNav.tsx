"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { CalendarDays, House, Menu, Plus, SquareKanban, X } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { QUICK_ITEMS, triggerQuickAdd } from "@/lib/quickAdd"
import { cn } from "@/lib/utils"

const TABS = [
  { href: "/dashboard", label: "Beranda", icon: House },
  { href: "/tugas", label: "Tugas", icon: SquareKanban },
  { href: "/jadwal", label: "Jadwal", icon: CalendarDays },
]

export function BottomNav({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const { canEdit } = useAuth()
  const [sheet, setSheet] = useState(false)

  const tab = (t: (typeof TABS)[number]) => {
    const active = pathname === t.href || pathname.startsWith(`${t.href}/`)
    const Icon = t.icon
    return (
      <Link
        key={t.href}
        href={t.href}
        className={cn(
          "relative flex flex-1 flex-col items-center gap-1 py-2 text-[10.5px] font-bold transition-colors",
          active ? "text-brand-700 dark:text-brand-200" : "text-ink-3",
        )}
      >
        {active ? <motion.span layoutId="bottom-active" className="absolute top-0 h-[3px] w-8 rounded-b-full bg-brand-500" /> : null}
        <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.4 : 2} />
        {t.label}
      </Link>
    )
  }

  return (
    <>
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        aria-label="Navigasi utama"
      >
        <div className="mx-auto flex max-w-md items-stretch px-2">
          {tab(TABS[0])}
          {tab(TABS[1])}
          <div className="flex flex-1 items-start justify-center">
            {canEdit ? (
              <button
                type="button"
                onClick={() => setSheet(true)}
                aria-label="Buat baru"
                className="-mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-900/30 ring-4 ring-[var(--bg)] transition active:scale-95"
              >
                <Plus className="h-6 w-6" strokeWidth={2.6} />
              </button>
            ) : null}
          </div>
          {tab(TABS[2])}
          <button
            type="button"
            onClick={onMenu}
            className="flex flex-1 flex-col items-center gap-1 py-2 text-[10.5px] font-bold text-ink-3"
          >
            <Menu className="h-[21px] w-[21px]" />
            Menu
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {sheet ? (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div
              className="absolute inset-0 bg-brand-950/50 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheet(false)}
            />
            <motion.div
              role="dialog"
              aria-label="Buat baru"
              className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-surface px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 38 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 90) setSheet(false)
              }}
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--line)]" />
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <p className="text-base font-extrabold text-ink">Buat baru</p>
                  <p className="text-xs text-ink-3">Pilih yang ingin dicatat</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSheet(false)}
                  aria-label="Tutup"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-ink-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {QUICK_ITEMS.map((q, i) => (
                  <motion.button
                    key={q.kind}
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.03 * i }}
                    onClick={() => {
                      setSheet(false)
                      triggerQuickAdd(q.kind, pathname, router.push)
                    }}
                    className="flex flex-col items-center gap-2 rounded-2xl px-1 py-3 text-center transition active:scale-95 active:bg-surface-2"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-200 ring-inset dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-800">
                      <q.icon className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] leading-tight font-bold text-ink">{q.label}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  )
}
