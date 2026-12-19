import type {
  DocCategory,
  EventType,
  ItemCategory,
  ItemCondition,
  MeetingType,
  PartnerStatus,
  PartnerType,
  PurchaseCategory,
  PurchasePriority,
  PurchaseStatus,
  ReportCondition,
  ReportType,
  Role,
  TaskPriority,
  TaskStatus,
  UnitStatus,
  Commodity,
  Checklist,
} from "./types"

export type Tone = "green" | "blue" | "amber" | "red" | "purple" | "slate" | "brown"

export const TONE_CLASS: Record<Tone, string> = {
  green: "bg-brand-50 text-brand-700 ring-brand-200/70 dark:bg-brand-900/50 dark:text-brand-200 dark:ring-brand-700/60",
  blue: "bg-sky-50 text-sky-700 ring-sky-200/70 dark:bg-sky-950/60 dark:text-sky-200 dark:ring-sky-800/60",
  amber: "bg-amber-50 text-amber-800 ring-amber-200/70 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-800/60",
  red: "bg-rose-50 text-rose-700 ring-rose-200/70 dark:bg-rose-950/50 dark:text-rose-200 dark:ring-rose-800/60",
  purple: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200/70 dark:bg-fuchsia-950/50 dark:text-fuchsia-200 dark:ring-fuchsia-800/60",
  slate: "bg-slate-100 text-slate-700 ring-slate-200/70 dark:bg-slate-800/60 dark:text-slate-200 dark:ring-slate-700/60",
  brown: "bg-earth-50 text-earth-700 ring-earth-200/70 dark:bg-earth-800/40 dark:text-earth-100 dark:ring-earth-600/50",
}

export const DOT_CLASS: Record<Tone, string> = {
  green: "bg-brand-500",
  blue: "bg-sky-500",
  amber: "bg-amber-500",
  red: "bg-rose-500",
  purple: "bg-fuchsia-500",
  slate: "bg-slate-400",
  brown: "bg-earth-500",
}

interface Meta {
  label: string
  tone: Tone
}

export const ROLE_META: Record<Role, Meta & { desc: string }> = {
  admin: { label: "Admin", tone: "brown", desc: "Akses penuh termasuk mengatur peran anggota" },
  operasional: { label: "Operasional", tone: "green", desc: "Bisa menambah, mengubah, dan menghapus data" },
  viewer: { label: "Viewer", tone: "blue", desc: "Hanya bisa melihat data" },
}

export const MEETING_TYPES: MeetingType[] = ["Internal", "Mitra", "Evaluasi", "Kompetisi", "Teknis"]
export const MEETING_TYPE_TONE: Record<MeetingType, Tone> = {
  Internal: "green",
  Mitra: "brown",
  Evaluasi: "amber",
  Kompetisi: "purple",
  Teknis: "blue",
}

export const EVENT_META: Record<EventType, Meta & { color: string }> = {
  meeting: { label: "Meeting", tone: "green", color: "#1a7f4b" },
  kunjungan: { label: "Kunjungan Lahan", tone: "brown", color: "#8f5f35" },
  instalasi: { label: "Instalasi", tone: "blue", color: "#3d6fd6" },
  maintenance: { label: "Maintenance", tone: "amber", color: "#b57a12" },
  deadline: { label: "Deadline", tone: "red", color: "#e11d48" },
  lainnya: { label: "Lainnya", tone: "slate", color: "#64748b" },
}

export const TASK_STATUS_META: Record<TaskStatus, Meta & { hint: string }> = {
  todo: { label: "Belum Mulai", tone: "slate", hint: "Tugas yang sudah dicatat dan menunggu dikerjakan" },
  doing: { label: "Dikerjakan", tone: "blue", hint: "Sedang dalam proses" },
  review: { label: "Ditinjau", tone: "amber", hint: "Menunggu pengecekan atau persetujuan" },
  done: { label: "Selesai", tone: "green", hint: "Tuntas dikerjakan" },
}
export const TASK_STATUSES: TaskStatus[] = ["todo", "doing", "review", "done"]

export const PRIORITY_META: Record<TaskPriority, Meta & { weight: number }> = {
  rendah: { label: "Rendah", tone: "slate", weight: 1 },
  sedang: { label: "Sedang", tone: "blue", weight: 2 },
  tinggi: { label: "Tinggi", tone: "amber", weight: 3 },
  urgent: { label: "Urgent", tone: "red", weight: 4 },
}
export const PRIORITIES: TaskPriority[] = ["urgent", "tinggi", "sedang", "rendah"]

export const ITEM_CATEGORIES: ItemCategory[] = ["Elektronik", "Sensor dan Kamera", "Energi", "Unit Perangkap", "Alat Kerja", "Lainnya"]

export const CONDITION_META: Record<ItemCondition, Meta> = {
  baik: { label: "Baik", tone: "green" },
  perlu_cek: { label: "Perlu Dicek", tone: "amber" },
  rusak: { label: "Rusak", tone: "red" },
}

export const UNIT_STATUS_META: Record<UnitStatus, Meta & { color: string, desc: string }> = {
  aktif: { label: "Aktif", tone: "green", color: "#1a7f4b", desc: "Beroperasi dan mengirim data" },
  maintenance: { label: "Maintenance", tone: "amber", color: "#b57a12", desc: "Sedang diperbaiki atau dirawat" },
  offline: { label: "Offline", tone: "red", color: "#e11d48", desc: "Tidak mengirim data" },
  gudang: { label: "Di Gudang", tone: "slate", color: "#64748b", desc: "Belum dipasang di lahan" },
}
export const UNIT_STATUSES: UnitStatus[] = ["aktif", "maintenance", "offline", "gudang"]
export const COMMODITIES: Commodity[] = ["Padi", "Jagung", "Bawang Merah", "Cabai"]

export const REPORT_TYPE_META: Record<ReportType, Meta> = {
  instalasi: { label: "Instalasi", tone: "blue" },
  maintenance: { label: "Maintenance", tone: "amber" },
  inspeksi: { label: "Inspeksi", tone: "green" },
  pencabutan: { label: "Pencabutan", tone: "slate" },
  otomatis: { label: "Otomatis dari alat", tone: "purple" },
}

export const REPORT_CONDITION_META: Record<ReportCondition, Meta> = {
  baik: { label: "Kondisi Baik", tone: "green" },
  tindak_lanjut: { label: "Perlu Tindak Lanjut", tone: "amber" },
  kritis: { label: "Kritis", tone: "red" },
}

export const CHECKLIST_LABELS: Record<keyof Checklist, string> = {
  kamera: "Kamera bersih dan fokus",
  panel_surya: "Panel surya mengisi daya",
  baterai: "Baterai di atas 40 persen",
  lampu_uv: "Lampu UV menyala",
  koneksi: "Koneksi data stabil",
  kebersihan: "Wadah perangkap dibersihkan",
}

export const EMPTY_CHECKLIST: Checklist = {
  kamera: false,
  panel_surya: false,
  baterai: false,
  lampu_uv: false,
  koneksi: false,
  kebersihan: false,
}

export const PARTNER_TYPES: PartnerType[] = ["Petani", "Kelompok Tani", "Dinas", "Kampus", "Investor", "Vendor"]
export const PARTNER_STATUS_META: Record<PartnerStatus, Meta> = {
  aktif: { label: "Aktif", tone: "green" },
  prospek: { label: "Prospek", tone: "blue" },
  nonaktif: { label: "Nonaktif", tone: "slate" },
}

export const DOC_CATEGORIES: DocCategory[] = ["SOP", "Proposal", "Laporan", "Kontrak", "Desain", "Lainnya"]
export const DOC_TONE: Record<DocCategory, Tone> = {
  SOP: "green",
  Proposal: "brown",
  Laporan: "blue",
  Kontrak: "purple",
  Desain: "amber",
  Lainnya: "slate",
}

export const ENTITY_LABEL: Record<string, string> = {
  profiles: "Anggota",
  meetings: "Notulensi",
  events: "Jadwal",
  tasks: "Tugas",
  inventory_items: "Inventaris",
  inventory_loans: "Peminjaman",
  trap_units: "Unit Perangkap",
  field_reports: "Laporan Lapangan",
  partners: "Mitra",
  documents: "Dokumen",
  purchases: "Pengadaan",
  activity_log: "Aktivitas",
}

export const DIVISIONS = ["Operasional", "Hardware", "AI dan Software", "Bisnis dan Mitra", "Desain dan Konten"]

/** Jumlah serangga per kunjungan yang dianggap perlu diwaspadai. Ubah sesuai standar tim. */
export const PEST_ALERT_THRESHOLD = 100

export const PURCHASE_STATUSES: PurchaseStatus[] = ["diajukan", "disetujui", "dibeli", "diterima", "ditolak"]
export const PURCHASE_STATUS_META: Record<PurchaseStatus, { label: string, tone: Tone, desc: string }> = {
  diajukan: { label: "Diajukan", tone: "amber", desc: "Menunggu keputusan ketua atau bendahara" },
  disetujui: { label: "Disetujui", tone: "blue", desc: "Boleh dibeli, menunggu realisasi" },
  dibeli: { label: "Dibeli", tone: "purple", desc: "Sudah dibayar, menunggu barang datang" },
  diterima: { label: "Diterima", tone: "green", desc: "Barang atau jasa sudah diterima" },
  ditolak: { label: "Ditolak", tone: "red", desc: "Tidak disetujui atau ditunda" },
}
export const PURCHASE_PRIORITIES: PurchasePriority[] = ["tinggi", "sedang", "rendah"]
export const PURCHASE_PRIORITY_META: Record<PurchasePriority, { label: string, tone: Tone }> = {
  tinggi: { label: "Tinggi", tone: "red" },
  sedang: { label: "Sedang", tone: "amber" },
  rendah: { label: "Rendah", tone: "slate" },
}
export const PURCHASE_CATEGORIES: PurchaseCategory[] = [
  "Peralatan",
  "Perlengkapan habis pakai",
  "Software / Langganan",
  "Jasa",
  "Transportasi",
  "Lainnya",
]
export const PURCHASE_UNITS = ["unit", "paket", "pcs", "bulan", "tahun", "set", "lembar", "rim", "meter", "liter", "kali"]
