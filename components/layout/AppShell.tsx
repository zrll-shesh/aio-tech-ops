"use client"

import { useEffect, useState, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import Image from "next/image"
import { useAuth } from "@/lib/auth"
import { Sidebar } from "./Sidebar"
import { Topbar } from "./Topbar"
import { CommandPalette } from "./CommandPalette"
import { BottomNav } from "./BottomNav"
import { AppAgent } from "@/components/features/AppPrefs"
import { LogoMark } from "@/components/brand/Logo"
import karst from "@/assets/sawah-karst.jpg"

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <span className="absolute inset-0 animate-ping rounded-full bg-brand-400/30" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-3xl bg-surface shadow-lg ring-1 ring-[var(--line)]">
            <LogoMark className="h-9" />
          </div>
        </div>
        <p className="text-xs font-medium text-ink-3">Memuat ruang kerja</p>
      </div>
    </div>
  )
}

function BackgroundField() {
  return (
    <div aria-hidden className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <Image
        src={karst}
        alt=""
        fill
        priority={false}
        placeholder="blur"
        sizes="100vw"
        className="scale-110 object-cover opacity-[0.10] blur-[2px] saturate-[0.85] dark:opacity-[0.07]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg)]/40 via-[var(--bg)]/80 to-[var(--bg)]" />
      <div className="app-mesh absolute inset-0" />
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, user } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    if (ready && !user) router.replace("/login")
  }, [ready, user, router])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  if (!ready) return <FullScreenLoader />

  if (!user) return <FullScreenLoader />

  return (
    <div className="relative min-h-screen bg-app">
      <BackgroundField />
      <div className="no-print fixed inset-y-0 left-0 z-50 hidden lg:block">
        <Sidebar />
      </div>

      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.div
              className="absolute inset-0 bg-brand-950/50 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              className="absolute inset-y-0 left-0 shadow-2xl"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
            >
              <Sidebar onNavigate={() => setMobileOpen(false)} />
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <div className="print-shell relative z-[1] lg:pl-[272px]">
        <Topbar onMenu={() => setMobileOpen(true)} onSearch={() => setPaletteOpen(true)} />
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="print-shell mx-auto w-full max-w-[1480px] px-4 pt-2 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pb-16"
        >
          {children}
        </motion.main>
      </div>

      <BottomNav onMenu={() => setMobileOpen(true)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <AppAgent />
    </div>
  )
}
