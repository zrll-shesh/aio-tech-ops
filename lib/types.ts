export type Role = "admin" | "operasional" | "viewer"

export interface Profile {
  id: string
  full_name: string
  nickname: string
  email: string
  role: Role
  position: string
  division: string
  phone: string
  created_at: string
}

export type MeetingType = "Internal" | "Mitra" | "Evaluasi" | "Kompetisi" | "Teknis"
export type MeetingStatus = "draft" | "final"

export interface Meeting {
  id: string
  title: string
  date: string
  start_time: string
  end_time: string
  location: string
  type: MeetingType
  status: MeetingStatus
  facilitator_id: string | null
  note_taker_id: string | null
  attendees: string[]
  agenda: string
  discussion: string
  decisions: string[]
  created_by: string | null
  created_at: string
}

export type EventType = "meeting" | "kunjungan" | "instalasi" | "maintenance" | "deadline" | "lainnya"

export interface CalendarEvent {
  id: string
  title: string
  description: string
  date: string
  start_time: string
  end_time: string
  type: EventType
  location: string
  attendees: string[]
  created_by: string | null
  created_at: string
}

export type TaskStatus = "todo" | "doing" | "review" | "done"
export type TaskPriority = "rendah" | "sedang" | "tinggi" | "urgent"

export interface Task {
  id: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  assignee_id: string | null
  due_date: string | null
  meeting_id: string | null
  completed_at: string | null
  created_by: string | null
  created_at: string
}

export type ItemCategory = "Elektronik" | "Sensor dan Kamera" | "Energi" | "Unit Perangkap" | "Alat Kerja" | "Lainnya"
export type ItemCondition = "baik" | "perlu_cek" | "rusak"

export interface InventoryItem {
  id: string
  code: string
  name: string
  category: ItemCategory
  quantity: number
  min_stock: number
  unit: string
  condition: ItemCondition
  location: string
  price: number
  notes: string
  created_at: string
}

export interface InventoryLoan {
  id: string
  item_id: string
  borrower_id: string | null
  quantity: number
  purpose: string
  loan_date: string
  due_date: string
  returned_at: string | null
  created_at: string
}

export type UnitStatus = "aktif" | "maintenance" | "offline" | "gudang"
export type Commodity = "Padi" | "Jagung" | "Bawang Merah" | "Cabai"

export interface TrapUnit {
  id: string
  code: string
  name: string
  partner_id: string | null
  location_name: string
  latitude: number
  longitude: number
  commodity: Commodity
  status: UnitStatus
  battery: number
  firmware: string
  installed_at: string | null
  last_service_at: string | null
  next_service_at: string | null
  last_seen_at: string | null
  notes: string
  created_at: string
}

export type ReportType = "instalasi" | "maintenance" | "inspeksi" | "pencabutan" | "otomatis"
export type ReportCondition = "baik" | "tindak_lanjut" | "kritis"

export interface Checklist {
  kamera: boolean
  panel_surya: boolean
  baterai: boolean
  lampu_uv: boolean
  koneksi: boolean
  kebersihan: boolean
}

export interface FieldReport {
  id: string
  unit_id: string | null
  officer_id: string | null
  visit_date: string
  type: ReportType
  condition: ReportCondition
  checklist: Checklist
  pest_count: number
  dominant_pest: string
  notes: string
  photos: string[]
  created_at: string
}

export type PartnerType = "Petani" | "Kelompok Tani" | "Dinas" | "Kampus" | "Investor" | "Vendor"
export type PartnerStatus = "aktif" | "prospek" | "nonaktif"

export interface Partner {
  id: string
  name: string
  type: PartnerType
  contact_person: string
  phone: string
  email: string
  location: string
  commodity: string
  land_area: number
  status: PartnerStatus
  notes: string
  created_at: string
}

export type DocCategory = "SOP" | "Proposal" | "Laporan" | "Kontrak" | "Desain" | "Lainnya"

export interface DocumentItem {
  id: string
  title: string
  category: DocCategory
  url: string
  file_ref: string | null
  file_name: string | null
  file_size: number | null
  file_type: string | null
  description: string
  owner_id: string | null
  created_at: string
}

export type ActivityAction = "create" | "update" | "delete"

export interface ActivityLog {
  id: string
  actor_id: string | null
  action: ActivityAction
  entity: TableName
  entity_label: string
  message: string
  created_at: string
}

export type PurchaseStatus = "diajukan" | "disetujui" | "ditolak" | "dibeli" | "diterima"
export type PurchasePriority = "tinggi" | "sedang" | "rendah"
export type PurchaseCategory = "Peralatan" | "Perlengkapan habis pakai" | "Software / Langganan" | "Jasa" | "Transportasi" | "Lainnya"

export interface Purchase {
  id: string
  budget_source: string
  proposer_id: string | null
  proposer_name: string
  item_name: string
  category: PurchaseCategory
  spec: string
  quantity: number
  unit: string
  unit_price: number
  priority: PurchasePriority
  reason: string
  ref_url: string
  status: PurchaseStatus
  approver_note: string
  decided_by: string | null
  decided_at: string | null
  vendor: string
  actual_total: number | null
  purchased_at: string | null
  received_at: string | null
  receipt_ref: string | null
  inventory_item_id: string | null
  created_at: string
}

export interface TableMap {
  profiles: Profile
  meetings: Meeting
  events: CalendarEvent
  tasks: Task
  inventory_items: InventoryItem
  inventory_loans: InventoryLoan
  trap_units: TrapUnit
  field_reports: FieldReport
  partners: Partner
  documents: DocumentItem
  purchases: Purchase
  activity_log: ActivityLog
}

export type TableName = keyof TableMap
