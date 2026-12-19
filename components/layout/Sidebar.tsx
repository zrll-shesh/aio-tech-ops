"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion } from "motion/react"
import { ChevronRight, LogOut } from "lucide-react"
import { NAV } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth"
import { ROLE_META } from "@/lib/constants"
import { LogoMark } from "@/components/brand/Logo"
import { Avatar } from "@/components/ui/primitives"

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { user, signOut } = useAuth()

  return (
    <aside className="relative flex h-full w-[272px] flex-col overflow-hidden bg-gradient-to-b from-brand-900 via-brand-900 to-brand-950 text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
          backgroundSize: "22px 22px",
        }}
      />
      <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />

      <Link href="/dashboard" onClick={onNavigate} className="relative flex items-center gap-3 px-6 pt-7 pb-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/8 ring-1 ring-white/10 backdrop-blur">
          <LogoMark variant="light" className="h-7" />
        </div>
        <div className="leading-none">
          <p className="text-lg font-extrabold tracking-tight">AIO Tech</p>
          <p className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-leaf-300/80 uppercase">Operations Hub</p>
        </div>
      </Link>

      <nav className="scroll-thin relative flex-1 space-y-5 overflow-y-auto px-4 pb-4">
        {NAV.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.18em] text-white/35 uppercase">{group.title}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors",
                        active ? "text-white" : "text-white/65 hover:bg-white/5 hover:text-white",
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="nav-active"
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-white/15 to-white/5 ring-1 ring-white/15"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        />
                      ) : null}
                      {active ? <span className="absolute top-1/2 -left-4 h-6 w-1 -translate-y-1/2 rounded-r-full bg-leaf-300" /> : null}
                      <Icon className={cn("relative h-[18px] w-[18px]", active ? "text-leaf-300" : "")} strokeWidth={2.1} />
                      <span className="relative">{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}

        <div className="relative mt-2 overflow-hidden rounded-2xl border border-white/10 [@media(max-height:940px)]:hidden bg-gradient-to-br from-brand-700/70 to-brand-900/40 p-4">
          <svg viewBox="0 0 120 80" className="absolute -right-4 -bottom-3 h-24 w-32 text-leaf-300/25" aria-hidden>
            <path d="M10 70 C 30 10, 90 0, 110 10 C 105 40, 70 75, 10 70 Z" fill="currentColor" />
            <path d="M14 68 C 45 45, 75 25, 106 12" stroke="currentColor" strokeWidth="2" fill="none" />
          </svg>
          <p className="relative text-sm leading-snug font-bold">
            Innovating for a<br />
            Smarter Agriculture
          </p>
          <div className="relative mt-3 h-0.5 w-8 rounded-full bg-leaf-300" />
        </div>
      </nav>

      {user ? (
        <div className="relative border-t border-white/10 p-3">
          <div className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-white/5">
            <Link href="/pengaturan" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={user.full_name} size="md" className="ring-white/10" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{user.full_name}</p>
                <p className="truncate text-[11px] text-white/50">{user.position || ROLE_META[user.role].label}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-white/40" />
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Keluar"
              title="Keluar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </aside>
  )
}
