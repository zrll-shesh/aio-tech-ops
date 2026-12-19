"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { format } from "date-fns"
import { id as localeId } from "date-fns/locale/id"
import { Bell, CalendarDays, LogOut, Menu, Moon, Plus, Search, Settings, Sun, UserRound } from "lucide-react"
import { QUICK_ITEMS, triggerQuickAdd } from "@/lib/quickAdd"
import { LangToggle } from "@/components/ui/LangToggle"
import { useAuth } from "@/lib/auth"
import { useTheme } from "@/lib/theme"
import { useAlerts } from "@/lib/insights"
import { cn } from "@/lib/utils"
import { DOT_CLASS, ROLE_META } from "@/lib/constants"
import { Dropdown, MenuItem } from "@/components/ui/overlay"
import { Avatar, Badge } from "@/components/ui/primitives"

export function Topbar({ onMenu, onSearch }: { onMenu: () => void, onSearch: () => void }) {
  const { user, mode, signOut, canEdit } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const { resolved, setTheme } = useTheme()
  const { alerts } = useAlerts()
  const today = format(new Date(), "EEE, d MMM yyyy", { locale: localeId })

  return (
    <header className="no-print sticky top-0 z-40 border-b border-transparent pt-[env(safe-area-inset-top)] bg-[color-mix(in_oklab,var(--bg)_82%,transparent)] backdrop-blur-xl">
      <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Buka menu"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink-2 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onSearch}
          className="group flex h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-line bg-surface px-4 text-left text-sm text-ink-3 shadow-[0_1px_2px_rgb(15_31_22/0.04)] transition hover:border-brand-300/60 md:max-w-md"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="truncate">Cari sesuatu</span>
          <kbd className="ml-auto hidden rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-ink-3 sm:inline">
            Ctrl K
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-2">
          {mode === "demo" ? (
            <Link
              href="/pengaturan#mode"
              className="hidden xl:block"
              title="Data tersimpan di browser ini. Hubungkan Supabase agar tersimpan online."
            >
              <Badge tone="amber" dot>
                Mode Demo
              </Badge>
            </Link>
          ) : (
            <span className="hidden xl:block">
              <Badge tone="green" dot>
                Tersinkron
              </Badge>
            </span>
          )}

          {canEdit ? (
            <Dropdown
              className="w-[300px]"
              trigger={({ toggle, open }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-label="Buat baru"
                  aria-expanded={open}
                  className="hidden h-11 items-center gap-2 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 px-4 text-sm font-bold text-white shadow-md shadow-brand-900/20 transition hover:brightness-110 lg:flex"
                >
                  <Plus className={cn("h-4 w-4 transition-transform", open && "rotate-45")} strokeWidth={2.6} />
                  Buat
                </button>
              )}
            >
              {(close) => (
                <div>
                  <p className="px-3 pt-2 pb-2 text-[11px] font-bold tracking-[0.14em] text-ink-3 uppercase">Buat cepat</p>
                  <div className="grid grid-cols-2 gap-1">
                    {QUICK_ITEMS.map((q) => (
                      <button
                        key={q.kind}
                        type="button"
                        onClick={() => {
                          close()
                          triggerQuickAdd(q.kind, pathname, router.push)
                        }}
                        className="flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-surface-2"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-200 ring-inset dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-800">
                          <q.icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13px] leading-tight font-bold text-ink">{q.label}</span>
                          <span className="block truncate text-[11px] text-ink-3">{q.desc}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Dropdown>
          ) : null}

          <LangToggle className="hidden sm:flex" />

          <button
            type="button"
            onClick={() => setTheme(resolved === "dark" ? "light" : "dark")}
            aria-label="Ganti tema"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-surface text-ink-2 transition hover:text-ink"
          >
            {resolved === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>

          <Dropdown
            className="w-[340px]"
            trigger={({ toggle }) => (
              <button
                type="button"
                onClick={toggle}
                aria-label="Notifikasi"
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-surface text-ink-2 transition hover:text-ink"
              >
                <Bell className="h-[18px] w-[18px]" />
                {alerts.length ? (
                  <span className="absolute top-2.5 right-2.5 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-60" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-500 ring-2 ring-[var(--surface)]" />
                  </span>
                ) : null}
              </button>
            )}
          >
            {(close) => (
              <div>
                <div className="flex items-center justify-between px-3 pt-2 pb-2">
                  <p className="text-sm font-bold text-ink">Perlu perhatian</p>
                  <span className="text-xs text-ink-3">{alerts.length} item</span>
                </div>
                {alerts.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-ink-3">Semua aman. Tidak ada yang mendesak.</p>
                ) : (
                  <div className="space-y-0.5">
                    {alerts.map((a) => (
                      <Link
                        key={a.id}
                        href={a.href}
                        onClick={close}
                        className="flex gap-3 rounded-xl px-3 py-2.5 transition hover:bg-surface-2"
                      >
                        <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", DOT_CLASS[a.tone])} />
                        <span className="min-w-0">
                          <span className="block text-[13px] font-semibold text-ink">{a.title}</span>
                          <span className="block truncate text-xs text-ink-3">{a.desc}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Dropdown>

          <div className="hidden h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-medium text-ink-2 md:flex">
            <CalendarDays className="h-4 w-4 text-brand-600" />
            <span className="whitespace-nowrap">{today}</span>
          </div>

          {user ? (
            <Dropdown
              trigger={({ toggle }) => (
                <button type="button" onClick={toggle} aria-label="Menu akun" className="rounded-full">
                  <Avatar name={user.full_name} size="md" />
                </button>
              )}
            >
              {(close) => (
                <div className="w-56">
                  <div className="px-3 pt-2 pb-3">
                    <p className="truncate text-sm font-bold text-ink">{user.full_name}</p>
                    <p className="truncate text-xs text-ink-3">{user.email}</p>
                    <Badge tone={ROLE_META[user.role].tone} className="mt-2">
                      {ROLE_META[user.role].label}
                    </Badge>
                  </div>
                  <div className="px-3 pb-2 sm:hidden">
                    <LangToggle className="h-10 w-full justify-between" />
                  </div>
                  <Link
                    href="/pengaturan"
                    onClick={close}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"
                  >
                    <UserRound className="h-4 w-4" /> Profil saya
                  </Link>
                  <Link
                    href="/pengaturan"
                    onClick={close}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"
                  >
                    <Settings className="h-4 w-4" /> Pengaturan
                  </Link>
                  <MenuItem
                    danger
                    icon={<LogOut className="h-4 w-4" />}
                    onClick={() => {
                      close()
                      void signOut()
                    }}
                  >
                    Keluar
                  </MenuItem>
                </div>
              )}
            </Dropdown>
          ) : null}
        </div>
      </div>
    </header>
  )
}
