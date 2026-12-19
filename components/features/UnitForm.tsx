"use client"

import { useState } from "react"
import { toast } from "sonner"
import { LocateFixed } from "lucide-react"
import type { Commodity, TrapUnit, UnitStatus } from "@/lib/types"
import { insertRow, updateRow, useTable } from "@/lib/store"
import { COMMODITIES, UNIT_STATUSES, UNIT_STATUS_META } from "@/lib/constants"
import { shiftDate, todayISO } from "@/lib/utils"
import { Modal } from "@/components/ui/overlay"
import { Button, Field, Input, Select, Textarea } from "@/components/ui/primitives"

export function UnitForm({ open, onClose, unit }: { open: boolean, onClose: () => void, unit?: TrapUnit | null }) {
  const { rows: units } = useTable("trap_units")
  const { rows: partners } = useTable("partners")
  const editing = !!unit
  const nextCode = () => {
    const max = units.reduce((m, u) => Math.max(m, Number(u.code.replace(/\D/g, "")) || 0), 0)
    return `PG-${String(max + 1).padStart(3, "0")}`
  }

  const [code, setCode] = useState(unit?.code ?? nextCode())
  const [name, setName] = useState(unit?.name ?? "")
  const [partnerId, setPartnerId] = useState(unit?.partner_id ?? "")
  const [locationName, setLocationName] = useState(unit?.location_name ?? "")
  const [lat, setLat] = useState(String(unit?.latitude ?? -7.2756))
  const [lng, setLng] = useState(String(unit?.longitude ?? 112.7936))
  const [commodity, setCommodity] = useState<Commodity>(unit?.commodity ?? "Padi")
  const [status, setStatus] = useState<UnitStatus>(unit?.status ?? "gudang")
  const [battery, setBattery] = useState(String(unit?.battery ?? 100))
  const [firmware, setFirmware] = useState(unit?.firmware ?? "v2.3.1")
  const [installedAt, setInstalledAt] = useState(unit?.installed_at ?? "")
  const [lastService, setLastService] = useState(unit?.last_service_at ?? "")
  const [nextService, setNextService] = useState(unit?.next_service_at ?? "")
  const [notes, setNotes] = useState(unit?.notes ?? "")
  const [saving, setSaving] = useState(false)

  const locate = () => {
    if (!navigator.geolocation) return toast.error("Browser tidak mendukung lokasi")
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6))
        setLng(pos.coords.longitude.toFixed(6))
        toast.success("Koordinat diisi dari lokasimu sekarang")
      },
      () => toast.error("Izin lokasi ditolak"),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const save = async () => {
    if (!name.trim()) return toast.error("Nama unit wajib diisi")
    const la = Number(lat)
    const lo = Number(lng)
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) {
      return toast.error("Koordinat tidak valid")
    }
    setSaving(true)
    const payload = {
      code: code.trim() || nextCode(),
      name: name.trim(),
      partner_id: partnerId || null,
      location_name: locationName.trim(),
      latitude: la,
      longitude: lo,
      commodity,
      status,
      battery: Math.max(0, Math.min(100, Math.round(Number(battery) || 0))),
      firmware: firmware.trim(),
      installed_at: installedAt || (status !== "gudang" && !editing ? todayISO() : null),
      last_service_at: lastService || null,
      next_service_at: nextService || (status !== "gudang" && !editing ? shiftDate(30) : null),
      last_seen_at: unit?.last_seen_at ?? null,
      notes: notes.trim(),
    }
    try {
      if (editing && unit) {
        const statusMsg =
          unit.status !== status ? `mengubah status unit "${payload.code}" menjadi ${UNIT_STATUS_META[status].label}` : undefined
        await updateRow("trap_units", unit.id, payload, { label: payload.code, message: statusMsg })
        toast.success("Unit diperbarui")
      } else {
        await insertRow("trap_units", payload, { label: payload.code })
        toast.success("Unit ditambahkan")
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan unit")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? `Edit Unit ${unit?.code}` : "Tambah Unit Perangkap"}
      description="Data unit AIO PestGuard yang terpasang di lahan mitra atau tersimpan di gudang."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={() => void save()} loading={saving}>
            Simpan
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Kode unit">
          <Input value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
        <Field label="Nama unit" required className="sm:col-span-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Perangkap Sawah Utara" />
        </Field>
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value as UnitStatus)}>
            {UNIT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {UNIT_STATUS_META[s].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Komoditas">
          <Select value={commodity} onChange={(e) => setCommodity(e.target.value as Commodity)}>
            {COMMODITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Mitra">
          <Select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
            <option value="">Belum ada mitra</option>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nama lokasi" className="sm:col-span-3">
          <Input value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="Kecamatan, Kabupaten" />
        </Field>
        <Field label="Latitude">
          <Input value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" />
        </Field>
        <Field label="Longitude">
          <Input value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" />
        </Field>
        <div className="flex items-end">
          <Button variant="soft" icon={LocateFixed} onClick={locate} className="w-full">
            Pakai lokasi saya
          </Button>
        </div>
        <Field label="Baterai (%)">
          <Input type="number" min={0} max={100} value={battery} onChange={(e) => setBattery(e.target.value)} />
        </Field>
        <Field label="Versi firmware">
          <Input value={firmware} onChange={(e) => setFirmware(e.target.value)} />
        </Field>
        <Field label="Tanggal instalasi">
          <Input type="date" value={installedAt} onChange={(e) => setInstalledAt(e.target.value)} />
        </Field>
        <Field label="Servis terakhir">
          <Input type="date" value={lastService} onChange={(e) => setLastService(e.target.value)} />
        </Field>
        <Field label="Servis berikutnya">
          <Input type="date" value={nextService} onChange={(e) => setNextService(e.target.value)} />
        </Field>
        <Field label="Catatan" className="sm:col-span-3">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Kendala, kondisi lahan, atau info penting lain"
          />
        </Field>
      </div>
    </Modal>
  )
}
