"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Database, Download, KeyRound, Monitor, Moon, Palette, Play, RotateCcw, Save, Sun, UserRound } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { useTheme, type ThemeChoice } from "@/lib/theme"
import { exportAllData, resetDemoData, updateRow, useTable } from "@/lib/store"
import { matchMember, normName, titleCase } from "@/lib/names"
import { getSupabase, isSupabaseConfigured, supabaseUrl } from "@/lib/supabase"
import { DIVISIONS, ROLE_META } from "@/lib/constants"
import { cn, downloadFile, todayISO } from "@/lib/utils"
import { LogoMark } from "@/components/brand/Logo"
import { AppPrefsCard } from "@/components/features/AppPrefs"
import { SampleDataCard } from "@/components/features/SampleData"
import { LangToggle } from "@/components/ui/LangToggle"
import { useConfirm } from "@/components/ui/overlay"
import { Avatar, Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select } from "@/components/ui/primitives"

export default function PengaturanPage() {
  const { user, mode, isAdmin } = useAuth()
  const { rows: profiles } = useTable("profiles")
  const { theme, setTheme } = useTheme()
  const confirm = useConfirm()
  const [name, setName] = useState(user?.full_name ?? "")
  const [nickname, setNickname] = useState(user?.nickname ?? "")
  const [position, setPosition] = useState(user?.position ?? "")
  const [division, setDivision] = useState(user?.division ?? DIVISIONS[0])
  const [phone, setPhone] = useState(user?.phone ?? "")
  const [saving, setSaving] = useState(false)
  const [pw, setPw] = useState("")
  const [pw2, setPw2] = useState("")
  const [pwSaving, setPwSaving] = useState(false)

  if (!user) return null

  const saveProfile = async () => {
    const full = titleCase(name)
    const nick = titleCase(nickname) || full.split(" ")[0]
    if (full.length < 3) return toast.error("Nama minimal 3 huruf")
    const rest = profiles.filter((o) => o.id !== user.id)
    for (const candidate of [full, nick]) {
      const hit = matchMember(candidate, rest)
      if (hit.status === "found" && [normName(hit.profile.full_name), normName(hit.profile.nickname)].includes(normName(candidate))) {
        return toast.error(`"${candidate}" sudah dipakai ${hit.profile.full_name}`)
      }
    }
    setSaving(true)
    try {
      await updateRow(
        "profiles",
        user.id,
        { full_name: full, nickname: nick, position: position.trim(), division, phone: phone.trim() },
        { label: full, message: "memperbarui profilnya" },
      )
      toast.success("Profil tersimpan")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan profil")
    } finally {
      setSaving(false)
    }
  }

  const changePassword = async () => {
    if (pw.length < 6) return toast.error("Password minimal 6 karakter")
    if (pw !== pw2) return toast.error("Konfirmasi password tidak sama")
    setPwSaving(true)
    try {
      const { error } = await getSupabase().auth.updateUser({ password: pw })
      if (error) throw error
      setPw("")
      setPw2("")
      toast.success("Password tim diganti. Beri tahu seluruh anggota password barunya.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengganti password")
    } finally {
      setPwSaving(false)
    }
  }

  const exportJSON = async () => {
    const data = await exportAllData()
    downloadFile(`backup-aio-tech-${todayISO()}.json`, JSON.stringify(data, null, 2), "application/json")
    toast.success("Backup diunduh")
  }

  const reset = async () => {
    const ok = await confirm({
      title: "Kembalikan data contoh?",
      description: "Semua perubahan di mode demo akan hilang dan diganti data contoh awal. Tindakan ini tidak bisa dibatalkan.",
      confirmLabel: "Reset data",
      danger: true,
    })
    if (!ok) return
    resetDemoData()
    toast.success("Data demo dikembalikan ke awal")
  }

  const themes: { value: ThemeChoice, label: string, icon: typeof Sun }[] = [
    { value: "light", label: "Terang", icon: Sun },
    { value: "dark", label: "Gelap", icon: Moon },
    { value: "system", label: "Ikuti sistem", icon: Monitor },
  ]

  let host = ""
  try {
    host = supabaseUrl ? new URL(supabaseUrl).hostname : ""
  } catch {
    host = ""
  }

  return (
    <div>
      <PageHeader eyebrow="Tim" title="Pengaturan" description="Atur profil, tampilan, koneksi database, dan cadangan data." />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <CardHeader icon={UserRound} title="Profil saya" subtitle="Ditampilkan di notulensi, tugas, dan log aktivitas" />
            <div className="mt-5 flex items-center gap-4">
              <Avatar name={name || user.full_name} size="xl" />
              <div>
                <p className="text-lg font-bold text-ink">{name || user.full_name}</p>
                <p className="text-sm text-ink-3">{user.email}</p>
                <Badge tone={ROLE_META[user.role].tone} className="mt-1.5">
                  {ROLE_META[user.role].label}
                </Badge>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nama lengkap">
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Nama panggilan" hint="Bisa dipakai untuk login">
                <Input value={nickname} onChange={(e) => setNickname(e.target.value)} />
              </Field>
              <Field label="Jabatan">
                <Input value={position} onChange={(e) => setPosition(e.target.value)} />
              </Field>
              <Field label="Divisi">
                <Select value={division} onChange={(e) => setDivision(e.target.value)}>
                  {[...new Set([division, ...DIVISIONS])].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Nomor HP">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
            </div>
            <div className="mt-5 flex justify-end">
              <Button icon={Save} onClick={() => void saveProfile()} loading={saving}>
                Simpan profil
              </Button>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <CardHeader icon={Palette} title="Tampilan" subtitle="Pilih tema yang paling nyaman di mata" />
            <div className="mt-5 grid grid-cols-3 gap-3">
              {themes.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTheme(t.value)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-2xl border p-4 text-sm font-semibold transition",
                    theme === t.value
                      ? "border-brand-400 bg-brand-50 text-brand-800 ring-4 ring-brand-400/10 dark:bg-brand-900/40 dark:text-brand-100"
                      : "border-line text-ink-2 hover:bg-surface-2",
                  )}
                >
                  <t.icon className="h-5 w-5" />
                  {t.label}
                </button>
              ))}
            </div>
            <div className="mt-5">
              <p className="mb-2 text-sm font-bold text-ink">Bahasa</p>
              <LangToggle variant="segmented" />
            </div>
            <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 ring-1 ring-[var(--line)] sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-sm font-bold text-ink">Animasi pembuka</p>
                <p className="text-xs text-ink-3">Tampil sekali setiap kali web dibuka di tab baru.</p>
              </div>
              <Button variant="secondary" icon={Play} onClick={() => window.dispatchEvent(new Event("aio:replay-intro"))}>
                Putar ulang
              </Button>
            </div>
          </Card>

          <AppPrefsCard />

          {isAdmin ? (
            <Card className="p-5 sm:p-6">
              <CardHeader icon={KeyRound} title="Password tim" subtitle="Satu password dipakai bersama oleh seluruh anggota" />
              {mode === "supabase" ? (
                <>
                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Password baru">
                      <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
                    </Field>
                    <Field label="Ulangi password baru">
                      <Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
                    </Field>
                  </div>
                  <div className="mt-5 flex justify-end">
                    <Button onClick={() => void changePassword()} loading={pwSaving}>
                      Ganti password tim
                    </Button>
                  </div>
                </>
              ) : (
                <p className="mt-4 text-[13px] leading-relaxed text-ink-2">
                  Di mode demo password tim diperiksa di server. Untuk menggantinya, isi environment variable TEAM_PASSWORD di Vercel dengan
                  password baru lalu lakukan Redeploy.
                </p>
              )}
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6" as="section">
            <div id="mode" className="scroll-mt-28" />
            <CardHeader
              icon={Database}
              title="Koneksi database"
              action={
                isSupabaseConfigured ? (
                  <Badge tone="green" dot>
                    Supabase
                  </Badge>
                ) : (
                  <Badge tone="amber" dot>
                    Mode Demo
                  </Badge>
                )
              }
            />
            {isSupabaseConfigured ? (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-2">
                <p>Data tersimpan online di Supabase dan tersinkron otomatis ke seluruh anggota tim secara realtime.</p>
                <p className="rounded-xl bg-surface-2 px-3 py-2 font-mono text-xs text-ink ring-1 ring-[var(--line)]">{host}</p>
              </div>
            ) : (
              <div className="mt-4 space-y-4 text-sm leading-relaxed text-ink-2">
                <p>
                  Saat ini data contoh disimpan di browser ini saja. Supaya data tersimpan online dan bisa dibuka seluruh tim, hubungkan
                  Supabase dengan tiga langkah berikut.
                </p>
                <ol className="space-y-3">
                  {[
                    "Buka SQL Editor di dashboard Supabase, tempel isi file supabase/schema.sql, lalu klik Run.",
                    "Buka Authentication lalu Users, buat akun tim dengan email tim@aiotech.id dan password tim, centang Auto Confirm User.",
                    "Di Vercel isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, lalu Redeploy. Orang pertama yang masuk otomatis menjadi admin.",
                  ].map((s, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-xs font-bold text-white">
                        {i + 1}
                      </span>
                      <span className="text-[13px] [overflow-wrap:anywhere]">{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Card>

          <SampleDataCard />

          <Card className="p-5 sm:p-6">
            <CardHeader icon={Download} title="Cadangan data" subtitle="Unduh seluruh data dalam satu file JSON" />
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="secondary" icon={Download} onClick={() => void exportJSON()}>
                Unduh backup
              </Button>
              {mode === "demo" ? (
                <Button variant="ghost" icon={RotateCcw} onClick={() => void reset()} className="text-rose-600">
                  Reset data demo
                </Button>
              ) : null}
            </div>
          </Card>

          <Card className="relative overflow-hidden p-5 sm:p-6">
            <div className="pointer-events-none absolute -right-10 -bottom-10 h-40 w-40 rounded-full bg-leaf-300/20 blur-2xl" />
            <div className="flex items-center gap-3">
              <LogoMark className="h-10" />
              <div>
                <p className="font-extrabold text-ink">AIO Tech Operations Hub</p>
                <p className="text-xs text-ink-3">Versi 1.1.0</p>
              </div>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-ink-2">
              Dibangun untuk tim operasional AIO PestGuard dengan Next.js, Tailwind CSS, Recharts, Leaflet, dan Supabase. Innovating for a
              Smarter Agriculture.
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
