"use client"

import { useEffect, useRef } from "react"
import {
  CalendarPlus,
  ClipboardPlus,
  FilePlus,
  FileText,
  Handshake,
  PackagePlus,
  ShoppingCart,
  SquareCheck,
  type LucideIcon,
} from "lucide-react"

export type QuickKind = "notulensi" | "tugas" | "jadwal" | "laporan" | "barang" | "mitra" | "dokumen" | "pengadaan"

export const QUICK_TARGET: Record<QuickKind, string> = {
  notulensi: "/notulensi",
  tugas: "/tugas",
  jadwal: "/jadwal",
  laporan: "/lapangan",
  barang: "/inventaris",
  mitra: "/mitra",
  dokumen: "/dokumen",
  pengadaan: "/pengadaan",
}

export const QUICK_ITEMS: { kind: QuickKind, label: string, desc: string, icon: LucideIcon }[] = [
  { kind: "tugas", label: "Tugas", desc: "Tindak lanjut dan PIC", icon: SquareCheck },
  { kind: "notulensi", label: "Notulensi", desc: "Catatan rapat baru", icon: FileText },
  { kind: "jadwal", label: "Jadwal", desc: "Kegiatan di kalender", icon: CalendarPlus },
  { kind: "laporan", label: "Laporan lapangan", desc: "Kunjungan unit", icon: ClipboardPlus },
  { kind: "pengadaan", label: "Pengajuan beli", desc: "Barang atau jasa", icon: ShoppingCart },
  { kind: "barang", label: "Barang", desc: "Tambah ke inventaris", icon: PackagePlus },
  { kind: "mitra", label: "Mitra", desc: "Petani atau vendor", icon: Handshake },
  { kind: "dokumen", label: "Dokumen", desc: "Unggah file atau tautan", icon: FilePlus },
]

export function triggerQuickAdd(kind: QuickKind, pathname: string, push: (href: string) => void) {
  const target = QUICK_TARGET[kind]
  if (pathname === target) window.dispatchEvent(new CustomEvent<QuickKind>("aio:quick-add", { detail: kind }))
  else push(`${target}?baru=1`)
}

/**
 * Membuka form "buat baru" di sebuah halaman, baik saat halaman dibuka dengan ?baru=1
 * maupun saat tombol Buat cepat ditekan ketika halaman itu sedang terbuka.
 */
export function useQuickAdd(kind: QuickKind, open: () => void, readUrl = true) {
  const ref = useRef(open)
  useEffect(() => {
    ref.current = open
  })
  useEffect(() => {
    if (readUrl) {
      const params = new URLSearchParams(window.location.search)
      if (params.get("baru") === "1") {
        ref.current()
        params.delete("baru")
        const q = params.toString()
        window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}`)
      }
    }
    const onQuick = (e: Event) => {
      if ((e as CustomEvent<QuickKind>).detail === kind) ref.current()
    }
    window.addEventListener("aio:quick-add", onQuick)
    return () => window.removeEventListener("aio:quick-add", onQuick)
  }, [kind, readUrl])
}
