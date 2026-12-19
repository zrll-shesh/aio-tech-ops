"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import { Bell, BellOff, Download, MonitorSmartphone, Share, SquarePlus } from "lucide-react"
import { disableNotifications, enableNotifications, showNotification, useNotifState, useNotificationDigest } from "@/lib/notify"
import { promptInstall, registerServiceWorker, useInstallState } from "@/lib/pwa"
import { Badge, Button, Card, CardHeader, Switch } from "@/components/ui/primitives"

/** Dipasang sekali di dalam AppShell setelah login. Tidak menampilkan apa pun. */
export function AppAgent() {
  useEffect(() => {
    registerServiceWorker()
  }, [])
  useNotificationDigest(true)
  return null
}

export function AppPrefsCard() {
  const notif = useNotifState()
  const install = useInstallState()

  const toggleNotif = async (on: boolean) => {
    if (!on) {
      disableNotifications()
      toast.success("Notifikasi dimatikan")
      return
    }
    const res = await enableNotifications()
    if (res === "on") {
      toast.success("Notifikasi aktif")
      void showNotification(
        "Notifikasi AIO Ops aktif",
        "Kamu akan menerima ringkasan harian dan peringatan penting.",
        "/dashboard",
        "aio-test",
      )
    } else if (res === "denied") toast.error("Izin notifikasi diblokir. Buka pengaturan situs di browser untuk mengizinkannya.")
    else if (res === "unsupported") toast.error("Browser ini belum mendukung notifikasi")
  }

  const install_ = async () => {
    const ok = await promptInstall()
    if (ok) toast.success("Aplikasi terpasang di perangkatmu")
  }

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={MonitorSmartphone}
        title="Aplikasi dan notifikasi"
        subtitle="Pasang di HP atau laptop dan terima pengingat penting"
      />

      <div className="mt-5 space-y-3">
        <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 ring-1 ring-[var(--line)] sm:flex-row sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200 ring-inset dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-800">
            {notif === "on" ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </span>
          <div className="flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
              Notifikasi browser
              {notif === "denied" ? (
                <Badge tone="red">Diblokir</Badge>
              ) : notif === "unsupported" ? (
                <Badge tone="slate">Tidak didukung</Badge>
              ) : null}
            </p>
            <p className="text-xs leading-relaxed text-ink-3">
              Ringkasan sekali sehari saat web dibuka, ditambah peringatan merah baru seperti unit tanpa sinyal, tugas lewat tenggat, atau
              stok habis.
            </p>
          </div>
          <Switch
            checked={notif === "on"}
            onChange={(v) => void toggleNotif(v)}
            disabled={notif === "unsupported" || notif === "denied"}
            label="Notifikasi browser"
          />
        </div>

        <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 ring-1 ring-[var(--line)] sm:flex-row sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-earth-50 text-earth-700 ring-1 ring-earth-200 ring-inset dark:bg-earth-800/30 dark:text-earth-200 dark:ring-earth-700">
            <Download className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
              Pasang sebagai aplikasi
              {install === "installed" ? <Badge tone="green">Terpasang</Badge> : null}
            </p>
            {install === "ios" ? (
              <p className="text-xs leading-relaxed text-ink-3">
                Di iPhone atau iPad, buka lewat Safari, ketuk <Share className="inline h-3.5 w-3.5 align-[-2px]" /> Bagikan, lalu pilih{" "}
                <SquarePlus className="inline h-3.5 w-3.5 align-[-2px]" /> Tambah ke Layar Utama.
              </p>
            ) : install === "installed" ? (
              <p className="text-xs leading-relaxed text-ink-3">Web ini sudah berjalan sebagai aplikasi di perangkat ini.</p>
            ) : (
              <p className="text-xs leading-relaxed text-ink-3">
                Ikon di layar utama, buka tanpa bilah browser, dan halaman tetap tampil saat sinyal hilang di lahan.
                {install === "unavailable" ? " Jika tombol tidak aktif, pakai menu browser lalu pilih Instal aplikasi." : ""}
              </p>
            )}
          </div>
          {install === "available" ? (
            <Button icon={Download} onClick={() => void install_()}>
              Pasang
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
