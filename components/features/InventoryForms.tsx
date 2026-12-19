"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { toast } from "sonner"
import { Download, Printer } from "lucide-react"
import type { InventoryItem, ItemCategory, ItemCondition } from "@/lib/types"
import { insertRow, updateRow, useTable } from "@/lib/store"
import { useAuth } from "@/lib/auth"
import { availableQty } from "@/lib/insights"
import { CONDITION_META, ITEM_CATEGORIES } from "@/lib/constants"
import { shiftDate, todayISO } from "@/lib/utils"
import { Modal } from "@/components/ui/overlay"
import { LogoMark } from "@/components/brand/Logo"
import { Button, Field, Input, LinkButton, Select, Textarea } from "@/components/ui/primitives"

export function ItemForm({ open, onClose, item }: { open: boolean, onClose: () => void, item?: InventoryItem | null }) {
  const { rows: items } = useTable("inventory_items")
  const editing = !!item
  const nextCode = () => {
    const max = items.reduce((m, it) => {
      const n = Number(it.code.replace(/\D/g, ""))
      return Number.isFinite(n) && n > m ? n : m
    }, 0)
    return `INV-${String(max + 1).padStart(3, "0")}`
  }
  const [code, setCode] = useState(item?.code ?? nextCode())
  const [name, setName] = useState(item?.name ?? "")
  const [category, setCategory] = useState<ItemCategory>(item?.category ?? "Elektronik")
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 1))
  const [minStock, setMinStock] = useState(String(item?.min_stock ?? 1))
  const [unit, setUnit] = useState(item?.unit ?? "pcs")
  const [condition, setCondition] = useState<ItemCondition>(item?.condition ?? "baik")
  const [location, setLocation] = useState(item?.location ?? "")
  const [price, setPrice] = useState(String(item?.price ?? 0))
  const [notes, setNotes] = useState(item?.notes ?? "")
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!name.trim()) {
      toast.error("Nama barang wajib diisi")
      return
    }
    const qty = Math.max(0, Math.round(Number(quantity) || 0))
    setSaving(true)
    const payload = {
      code: code.trim() || nextCode(),
      name: name.trim(),
      category,
      quantity: qty,
      min_stock: Math.max(0, Math.round(Number(minStock) || 0)),
      unit: unit.trim() || "pcs",
      condition,
      location: location.trim(),
      price: Math.max(0, Math.round(Number(price) || 0)),
      notes: notes.trim(),
    }
    try {
      if (editing && item) {
        await updateRow("inventory_items", item.id, payload, { label: payload.name })
        toast.success("Barang diperbarui")
      } else {
        await insertRow("inventory_items", payload, { label: payload.name })
        toast.success("Barang ditambahkan")
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan barang")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit Barang" : "Tambah Barang"}
      description="Catat komponen, alat kerja, dan unit perangkap yang dimiliki tim."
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Kode barang">
          <Input value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
        <Field label="Kategori">
          <Select value={category} onChange={(e) => setCategory(e.target.value as ItemCategory)}>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nama barang" required className="sm:col-span-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Raspberry Pi 5 8GB" />
        </Field>
        <div className="grid grid-cols-[1fr_90px] gap-3">
          <Field label="Jumlah total">
            <Input type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </Field>
          <Field label="Satuan">
            <Input value={unit} onChange={(e) => setUnit(e.target.value)} />
          </Field>
        </div>
        <Field label="Stok minimum" hint="Peringatan muncul saat stok siap pakai di bawah angka ini">
          <Input type="number" min={0} value={minStock} onChange={(e) => setMinStock(e.target.value)} />
        </Field>
        <Field label="Kondisi">
          <Select value={condition} onChange={(e) => setCondition(e.target.value as ItemCondition)}>
            {(Object.keys(CONDITION_META) as ItemCondition[]).map((c) => (
              <option key={c} value={c}>
                {CONDITION_META[c].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Harga satuan (Rp)">
          <Input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label="Lokasi penyimpanan" className="sm:col-span-2">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Rak, gudang, atau ruangan" />
        </Field>
        <Field label="Catatan" className="sm:col-span-2">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </div>
    </Modal>
  )
}

export function LoanForm({ open, onClose, item }: { open: boolean, onClose: () => void, item: InventoryItem }) {
  const { user } = useAuth()
  const { rows: profiles } = useTable("profiles")
  const { rows: loans } = useTable("inventory_loans")
  const avail = availableQty(item, loans)
  const [borrower, setBorrower] = useState(user?.id ?? "")
  const [qty, setQty] = useState("1")
  const [purpose, setPurpose] = useState("")
  const [loanDate, setLoanDate] = useState(todayISO())
  const [dueDate, setDueDate] = useState(shiftDate(7))
  const [saving, setSaving] = useState(false)

  const save = async () => {
    const n = Math.round(Number(qty) || 0)
    if (n < 1) return toast.error("Jumlah minimal 1")
    if (n > avail) return toast.error(`Stok siap pakai hanya ${avail} ${item.unit}`)
    if (!borrower) return toast.error("Pilih peminjam")
    if (dueDate < loanDate) return toast.error("Tanggal kembali harus setelah tanggal pinjam")
    setSaving(true)
    try {
      await insertRow(
        "inventory_loans",
        {
          item_id: item.id,
          borrower_id: borrower,
          quantity: n,
          purpose: purpose.trim(),
          loan_date: loanDate,
          due_date: dueDate,
          returned_at: null,
        },
        { label: item.name, message: `mencatat peminjaman "${item.name}" sebanyak ${n} ${item.unit}` },
      )
      toast.success("Peminjaman dicatat")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mencatat peminjaman")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Pinjam Barang"
      description={`${item.code} ${item.name}. Siap pakai ${avail} ${item.unit}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={() => void save()} loading={saving} disabled={avail < 1}>
            Catat peminjaman
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Peminjam">
          <Select value={borrower} onChange={(e) => setBorrower(e.target.value)}>
            <option value="">Pilih anggota</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Jumlah">
          <Input type="number" min={1} max={avail} value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        <Field label="Keperluan">
          <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Contoh: Maintenance unit PG-004" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tanggal pinjam">
            <Input type="date" value={loanDate} onChange={(e) => setLoanDate(e.target.value)} />
          </Field>
          <Field label="Rencana kembali">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  )
}

export function QRModal({ open, onClose, item }: { open: boolean, onClose: () => void, item: InventoryItem }) {
  const [src, setSrc] = useState("")
  useEffect(() => {
    const url = `${window.location.origin}/inventaris?item=${item.id}`
    QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: "#123a26", light: "#ffffff" }, errorCorrectionLevel: "H" })
      .then(setSrc)
      .catch(() => setSrc(""))
  }, [item.id])

  const printLabel = () => {
    const w = window.open("", "_blank", "width=420,height=560")
    if (!w) return
    const doc = w.document
    doc.title = `Label ${item.code}`
    const wrap = doc.createElement("div")
    wrap.style.fontFamily = "system-ui, sans-serif"
    wrap.style.textAlign = "center"
    wrap.style.padding = "24px"
    const img = doc.createElement("img")
    img.src = src
    img.style.width = "260px"
    const code = doc.createElement("h2")
    code.textContent = item.code
    code.style.margin = "12px 0 4px"
    const name = doc.createElement("p")
    name.textContent = item.name
    name.style.margin = "0"
    const brand = doc.createElement("p")
    brand.textContent = "Inventaris AIO Tech"
    brand.style.color = "#7b8a80"
    brand.style.fontSize = "12px"
    wrap.append(img, code, name, brand)
    doc.body.append(wrap)
    img.onload = () => {
      w.print()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="QR Code Barang"
      description="Tempel label ini di barang. Scan dengan kamera HP untuk langsung membuka datanya."
    >
      <div className="flex flex-col items-center">
        <div className="relative rounded-3xl border border-line bg-white p-5 shadow-sm">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={`QR ${item.code}`} className="h-56 w-56" />
          ) : (
            <div className="skeleton h-56 w-56" />
          )}
          <div className="absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-white shadow ring-4 ring-white">
            <LogoMark className="h-7" />
          </div>
        </div>
        <p className="mt-4 text-lg font-extrabold text-ink">{item.code}</p>
        <p className="text-sm text-ink-2">{item.name}</p>
        <div className="mt-5 flex gap-2">
          {src ? (
            <LinkButton href={src} download={`QR-${item.code}.png`} variant="secondary" icon={Download}>
              Unduh PNG
            </LinkButton>
          ) : null}
          <Button icon={Printer} onClick={printLabel} disabled={!src}>
            Cetak label
          </Button>
        </div>
      </div>
    </Modal>
  )
}
