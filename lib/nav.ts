import {
  ChartColumn,
  CalendarDays,
  ClipboardCheck,
  FileText,
  FolderOpen,
  Handshake,
  LayoutDashboard,
  Package,
  RotateCcwClock,
  ScanLine,
  Settings,
  ShoppingCart,
  SquareKanban,
  Users,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  desc: string
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

export const NAV: NavGroup[] = [
  {
    title: "Ringkasan",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, desc: "Gambaran operasional hari ini" },
      { href: "/analitik", label: "Analitik", icon: ChartColumn, desc: "Tren dan insight dari data tim" },
    ],
  },
  {
    title: "Operasional",
    items: [
      { href: "/notulensi", label: "Notulensi", icon: FileText, desc: "Catatan rapat dan keputusan" },
      { href: "/jadwal", label: "Penjadwalan", icon: CalendarDays, desc: "Kalender kegiatan tim" },
      { href: "/tugas", label: "Tugas", icon: SquareKanban, desc: "Papan kerja dan tindak lanjut" },
      { href: "/inventaris", label: "Inventaris", icon: Package, desc: "Stok barang dan peminjaman" },
      { href: "/pengadaan", label: "Pengadaan", icon: ShoppingCart, desc: "Pengajuan, persetujuan, dan catatan pembelian" },
    ],
  },
  {
    title: "Lapangan",
    items: [
      { href: "/perangkat", label: "Unit Perangkap", icon: ScanLine, desc: "Sebaran dan kondisi unit PestGuard" },
      { href: "/lapangan", label: "Laporan Lapangan", icon: ClipboardCheck, desc: "Kunjungan, instalasi, dan maintenance" },
      { href: "/mitra", label: "Mitra dan Lahan", icon: Handshake, desc: "Petani, kelompok tani, dan vendor" },
    ],
  },
  {
    title: "Tim",
    items: [
      { href: "/tim", label: "Anggota Tim", icon: Users, desc: "Peran dan beban kerja anggota" },
      { href: "/dokumen", label: "Dokumen", icon: FolderOpen, desc: "SOP, proposal, dan laporan" },
      { href: "/aktivitas", label: "Log Aktivitas", icon: RotateCcwClock, desc: "Riwayat perubahan data" },
      { href: "/pengaturan", label: "Pengaturan", icon: Settings, desc: "Profil, tampilan, dan data" },
    ],
  },
]

export const NAV_FLAT: NavItem[] = NAV.flatMap((g) => g.items)
