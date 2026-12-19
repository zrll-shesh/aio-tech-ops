"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Handshake, LandPlot, Mail, MapPin, MessageCircle, Pencil, Phone, Plus, ScanLine, Sprout, Trash, UserRound } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { deleteRow, insertRow, updateRow, useTable } from "@/lib/store"
import { PARTNER_STATUS_META, PARTNER_TYPES } from "@/lib/constants"
import type { Partner, PartnerStatus, PartnerType } from "@/lib/types"
import { cn, fmtNumber } from "@/lib/utils"
import { Modal, useConfirm } from "@/components/ui/overlay"
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LinkButton,
  PageHeader,
  SearchInput,
  Select,
  Skeleton,
  StatPill,
  Textarea,
} from "@/components/ui/primitives"
import { useQuickAdd } from "@/lib/quickAdd"

export default function MitraPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[600px] rounded-3xl" />}>
      <Mitra />
    </Suspense>
  )
}

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, "")
  const intl = digits.startsWith("0") ? `62${digits.slice(1)}` : digits
  return `https://wa.me/${intl}`
}

function Mitra() {
  const { canEdit } = useAuth()
  const confirm = useConfirm()
  const params = useSearchParams()
  const router = useRouter()
  const partners = useTable("partners")
  const units = useTable("trap_units")
  const [q, setQ] = useState("")
  const [type, setType] = useState<"semua" | PartnerType>("semua")
  const [status, setStatus] = useState<"semua" | PartnerStatus>("semua")
  const [form, setForm] = useState<{ open: boolean, partner: Partner | null }>({ open: false, partner: null })
  useQuickAdd("mitra", () => canEdit && setForm({ open: true, partner: null }))

  const openId = params.get("open")
  useEffect(() => {
    if (!openId || partners.loading) return
    const p = partners.rows.find((x) => x.id === openId)
    if (p) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({ open: true, partner: p })
    }
  }, [openId, partners.loading, partners.rows])

  const summary = useMemo(() => {
    const active = partners.rows.filter((p) => p.status === "aktif")
    return {
      active: active.length,
      prospects: partners.rows.filter((p) => p.status === "prospek").length,
      area: active.reduce((s, p) => s + (p.land_area || 0), 0),
      farmers: partners.rows.filter((p) => p.type === "Petani" || p.type === "Kelompok Tani").length,
      units: units.rows.filter((u) => u.partner_id && u.status !== "gudang").length,
    }
  }, [partners.rows, units.rows])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return partners.rows
      .filter((p) => type === "semua" || p.type === type)
      .filter((p) => status === "semua" || p.status === status)
      .filter((p) => !term || [p.name, p.contact_person, p.location, p.commodity].some((s) => s.toLowerCase().includes(term)))
      .sort((a, b) =>
        a.status === b.status
          ? a.name.localeCompare(b.name)
          : a.status === "aktif"
            ? -1
            : b.status === "aktif"
              ? 1
              : a.status.localeCompare(b.status),
      )
  }, [partners.rows, q, type, status])

  const remove = async (p: Partner) => {
    const ok = await confirm({
      title: "Hapus mitra?",
      description: `${p.name} akan dihapus. Unit yang terhubung tetap ada tanpa mitra.`,
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("partners", p.id, { label: p.name })
      toast.success("Mitra dihapus")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  const closeForm = () => {
    setForm({ open: false, partner: null })
    if (openId) router.replace("/mitra")
  }

  return (
    <div>
      <PageHeader
        eyebrow="Lapangan"
        title="Mitra dan Lahan"
        description="Daftar petani, kelompok tani, dinas, kampus, investor, dan vendor yang bekerja sama dengan AIO Tech. Hubungi langsung lewat WhatsApp dari kartu mitra."
        actions={
          canEdit ? (
            <Button icon={Plus} onClick={() => setForm({ open: true, partner: null })}>
              Tambah mitra
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <StatPill label="Mitra aktif" value={summary.active} />
        <StatPill label="Prospek" value={summary.prospects} tone="blue" />
        <StatPill label="Luas lahan dampingan" value={`${fmtNumber(summary.area)} ha`} tone="brown" />
        <StatPill label="Unit terpasang di mitra" value={summary.units} tone="green" />
      </div>

      <Card className="mb-6 grid grid-cols-2 gap-2 p-3 md:flex md:items-center md:gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="Cari nama, kontak, lokasi, komoditas" className="col-span-2 flex-1" />
        <Select value={type} onChange={(e) => setType(e.target.value as typeof type)} className="md:w-44">
          <option value="semua">Semua jenis</option>
          {PARTNER_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="md:w-40">
          <option value="semua">Semua status</option>
          {(Object.keys(PARTNER_STATUS_META) as PartnerStatus[]).map((s) => (
            <option key={s} value={s}>
              {PARTNER_STATUS_META[s].label}
            </option>
          ))}
        </Select>
      </Card>

      {partners.loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-60 rounded-3xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Handshake}
            title="Belum ada mitra"
            description="Tambahkan mitra pertama untuk mulai mencatat lahan dampingan."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const unitCount = units.rows.filter((u) => u.partner_id === p.id).length
            return (
              <div key={p.id} className={cn("card card-hover flex flex-col p-5", openId === p.id && "ring-2 ring-brand-400")}>
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-earth-50 to-leaf-100 text-earth-700 ring-1 ring-earth-100 dark:from-earth-800/50 dark:to-brand-950 dark:text-earth-100 dark:ring-earth-700/40">
                    {p.type === "Petani" || p.type === "Kelompok Tani" ? <Sprout className="h-6 w-6" /> : <Handshake className="h-6 w-6" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-ink-3">{p.type}</p>
                    <h3 className="truncate text-base font-bold text-ink">{p.name}</h3>
                  </div>
                  <Badge tone={PARTNER_STATUS_META[p.status].tone} dot>
                    {PARTNER_STATUS_META[p.status].label}
                  </Badge>
                </div>
                <div className="mt-4 space-y-1.5 text-[13px] text-ink-2">
                  <p className="flex items-center gap-2">
                    <UserRound className="h-3.5 w-3.5 text-ink-3" /> {p.contact_person || "Kontak belum dicatat"}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-ink-3" /> {p.location || "Lokasi belum dicatat"}
                  </p>
                  <p className="flex items-center gap-2">
                    <Sprout className="h-3.5 w-3.5 text-ink-3" /> {p.commodity || "Komoditas belum dicatat"}
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-surface-2 p-2.5 ring-1 ring-[var(--line)]">
                    <p className="flex items-center gap-1 text-[10.5px] font-semibold text-ink-3">
                      <LandPlot className="h-3 w-3" /> Luas lahan
                    </p>
                    <p className="text-sm font-extrabold text-ink">
                      {p.land_area ? `${String(p.land_area).replace(".", ",")} ha` : "Tidak ada"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-2.5 ring-1 ring-[var(--line)]">
                    <p className="flex items-center gap-1 text-[10.5px] font-semibold text-ink-3">
                      <ScanLine className="h-3 w-3" /> Unit PestGuard
                    </p>
                    <p className="text-sm font-extrabold text-ink">{unitCount}</p>
                  </div>
                </div>
                {p.notes ? <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-ink-3">{p.notes}</p> : null}
                <div className="mt-auto flex items-center gap-2 border-t border-line pt-4">
                  {p.phone ? (
                    <>
                      <LinkButton href={waLink(p.phone)} external size="sm" variant="soft" icon={MessageCircle}>
                        WhatsApp
                      </LinkButton>
                      <LinkButton href={`tel:${p.phone}`} external size="icon" variant="secondary" aria-label={`Telepon ${p.name}`}>
                        <Phone className="h-4 w-4" />
                      </LinkButton>
                    </>
                  ) : null}
                  {p.email ? (
                    <LinkButton href={`mailto:${p.email}`} external size="icon" variant="secondary" aria-label={`Email ${p.name}`}>
                      <Mail className="h-4 w-4" />
                    </LinkButton>
                  ) : null}
                  {canEdit ? (
                    <div className="ml-auto flex gap-1">
                      <Button size="icon" variant="ghost" aria-label="Edit mitra" onClick={() => setForm({ open: true, partner: p })}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" aria-label="Hapus mitra" onClick={() => void remove(p)} className="text-rose-600">
                        <Trash className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {form.open ? <PartnerForm onClose={closeForm} partner={form.partner} /> : null}
    </div>
  )
}

function PartnerForm({ onClose, partner }: { onClose: () => void, partner: Partner | null }) {
  const { canEdit } = useAuth()
  const [name, setName] = useState(partner?.name ?? "")
  const [type, setType] = useState<PartnerType>(partner?.type ?? "Petani")
  const [status, setStatus] = useState<PartnerStatus>(partner?.status ?? "aktif")
  const [contact, setContact] = useState(partner?.contact_person ?? "")
  const [phone, setPhone] = useState(partner?.phone ?? "")
  const [email, setEmail] = useState(partner?.email ?? "")
  const [location, setLocation] = useState(partner?.location ?? "")
  const [commodity, setCommodity] = useState(partner?.commodity ?? "")
  const [area, setArea] = useState(String(partner?.land_area ?? 0))
  const [notes, setNotes] = useState(partner?.notes ?? "")
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!name.trim()) return toast.error("Nama mitra wajib diisi")
    setSaving(true)
    const payload = {
      name: name.trim(),
      type,
      status,
      contact_person: contact.trim(),
      phone: phone.trim(),
      email: email.trim(),
      location: location.trim(),
      commodity: commodity.trim(),
      land_area: Math.max(0, Number(area.replace(",", ".")) || 0),
      notes: notes.trim(),
    }
    try {
      if (partner) {
        await updateRow("partners", partner.id, payload, { label: payload.name })
        toast.success("Mitra diperbarui")
      } else {
        await insertRow("partners", payload, { label: payload.name })
        toast.success("Mitra ditambahkan")
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan mitra")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={partner ? (canEdit ? "Edit Mitra" : "Detail Mitra") : "Tambah Mitra"}
      footer={
        canEdit ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              Simpan
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
        )
      }
    >
      <fieldset disabled={!canEdit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nama mitra" required className="sm:col-span-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama petani, kelompok, atau lembaga" />
        </Field>
        <Field label="Jenis">
          <Select value={type} onChange={(e) => setType(e.target.value as PartnerType)}>
            {PARTNER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value as PartnerStatus)}>
            {(Object.keys(PARTNER_STATUS_META) as PartnerStatus[]).map((s) => (
              <option key={s} value={s}>
                {PARTNER_STATUS_META[s].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nama kontak">
          <Input value={contact} onChange={(e) => setContact(e.target.value)} />
        </Field>
        <Field label="Nomor HP atau WhatsApp">
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="08xxxxxxxxxx" />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Lokasi">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Kecamatan, Kabupaten" />
        </Field>
        <Field label="Komoditas">
          <Input value={commodity} onChange={(e) => setCommodity(e.target.value)} placeholder="Padi, jagung, bawang merah" />
        </Field>
        <Field label="Luas lahan (ha)">
          <Input value={area} onChange={(e) => setArea(e.target.value)} inputMode="decimal" />
        </Field>
        <Field label="Catatan" className="sm:col-span-2">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        </Field>
      </fieldset>
    </Modal>
  )
}
