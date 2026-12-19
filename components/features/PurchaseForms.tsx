"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import {
  Ban,
  CircleCheck,
  ExternalLink,
  FileSpreadsheet,
  PackageCheck,
  Pencil,
  ReceiptText,
  ShoppingBag,
  Trash,
  TriangleAlert,
  Undo2,
} from "lucide-react"
import type { ItemCategory, Purchase, PurchaseCategory, PurchasePriority, PurchaseStatus } from "@/lib/types"
import { deleteRow, insertRow, insertRows, updateRow, useTable } from "@/lib/store"
import { useAuth } from "@/lib/auth"
import { PURCHASE_CATEGORIES, PURCHASE_PRIORITIES, PURCHASE_PRIORITY_META, PURCHASE_STATUS_META, PURCHASE_UNITS } from "@/lib/constants"
import { cn, fmtCurrency, fmtDate, todayISO } from "@/lib/utils"
import { compressImage, deleteFile, uploadFile } from "@/lib/files"
import { parseRAB, type RabParseResult } from "@/lib/rab"
import { Modal, useConfirm } from "@/components/ui/overlay"
import { FileDrop, Lightbox, StoredImage } from "@/components/ui/files"
import { Avatar, Badge, Button, Field, Input, LinkButton, Select, Switch, Textarea } from "@/components/ui/primitives"

export const purchaseTotal = (p: Pick<Purchase, "quantity" | "unit_price">) => p.quantity * p.unit_price

const numberIn = (v: string) => Math.max(0, Math.round(Number(v.replace(/[^\d]/g, "")) || 0))
const fmtPlain = (n: number) => (n ? new Intl.NumberFormat("id-ID").format(n) : "")

function MoneyInput({ value, onChange, placeholder }: { value: number, onChange: (n: number) => void, placeholder?: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-ink-3">Rp</span>
      <Input
        inputMode="numeric"
        value={fmtPlain(value)}
        onChange={(e) => onChange(numberIn(e.target.value))}
        placeholder={placeholder ?? "0"}
        className="pl-10 tabular-nums"
      />
    </div>
  )
}

/* Form pengajuan */

export function PurchaseForm({
  purchase,
  onClose,
  defaultSource,
}: {
  purchase: Purchase | null
  onClose: () => void
  defaultSource?: string
}) {
  const { user, isAdmin } = useAuth()
  const { rows: profiles } = useTable("profiles")
  const { rows: all } = useTable("purchases")
  const sources = useMemo(() => [...new Set(all.map((p) => p.budget_source).filter(Boolean))], [all])

  const [source, setSource] = useState(purchase?.budget_source ?? defaultSource ?? sources[0] ?? "Kas operasional")
  const [proposer, setProposer] = useState(purchase?.proposer_id ?? user?.id ?? "")
  const [item, setItem] = useState(purchase?.item_name ?? "")
  const [category, setCategory] = useState<PurchaseCategory>(purchase?.category ?? "Peralatan")
  const [spec, setSpec] = useState(purchase?.spec ?? "")
  const [qty, setQty] = useState(String(purchase?.quantity ?? 1))
  const [unit, setUnit] = useState(purchase?.unit ?? "unit")
  const [price, setPrice] = useState(purchase?.unit_price ?? 0)
  const [priority, setPriority] = useState<PurchasePriority>(purchase?.priority ?? "sedang")
  const [reason, setReason] = useState(purchase?.reason ?? "")
  const [ref, setRef] = useState(purchase?.ref_url ?? "")
  const [saving, setSaving] = useState(false)

  const quantity = Math.max(1, Math.round(Number(qty) || 1))
  const total = quantity * price
  const locked = !!purchase && purchase.status !== "diajukan" && !isAdmin

  const save = async () => {
    if (!item.trim()) return toast.error("Nama barang atau kebutuhan wajib diisi")
    if (!price) return toast.error("Isi perkiraan harga satuan")
    if (ref.trim() && !/^https?:\/\//i.test(ref.trim())) return toast.error("Link referensi harus diawali https://")
    const prof = profiles.find((p) => p.id === proposer)
    const payload = {
      budget_source: source.trim() || "Kas operasional",
      proposer_id: prof?.id ?? null,
      proposer_name: prof?.full_name ?? purchase?.proposer_name ?? "",
      item_name: item.trim(),
      category,
      spec: spec.trim(),
      quantity,
      unit: unit.trim() || "unit",
      unit_price: price,
      priority,
      reason: reason.trim(),
      ref_url: ref.trim(),
    }
    setSaving(true)
    try {
      if (purchase) {
        await updateRow("purchases", purchase.id, payload, { label: payload.item_name })
        toast.success("Pengajuan diperbarui")
      } else {
        await insertRow(
          "purchases",
          {
            ...payload,
            status: "diajukan",
            approver_note: "",
            decided_by: null,
            decided_at: null,
            vendor: "",
            actual_total: null,
            purchased_at: null,
            received_at: null,
            receipt_ref: null,
            inventory_item_id: null,
          },
          { label: payload.item_name, message: `mengajukan pembelian "${payload.item_name}" senilai ${fmtCurrency(total)}` },
        )
        toast.success("Pengajuan terkirim", { description: "Menunggu keputusan ketua atau bendahara." })
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan pengajuan")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={purchase ? "Edit Pengajuan" : "Pengajuan Pembelian"}
      description="Satu barang atau kebutuhan per pengajuan. Total terhitung otomatis dari jumlah dan harga satuan."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={() => void save()} loading={saving} disabled={locked}>
            {purchase ? "Simpan" : "Ajukan"}
          </Button>
        </>
      }
    >
      {locked ? (
        <p className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Pengajuan sudah diputuskan. Hanya admin yang dapat mengubah isinya.
        </p>
      ) : null}
      <fieldset disabled={locked} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Sumber anggaran" hint="Contoh: Pertamuda 2026 atau Kas operasional">
          <Input value={source} onChange={(e) => setSource(e.target.value)} list="budget-sources" />
          <datalist id="budget-sources">
            {sources.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field label="Nama pengusul">
          <Select value={proposer} onChange={(e) => setProposer(e.target.value)}>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nama barang atau kebutuhan" required className="sm:col-span-2">
          <Input value={item} onChange={(e) => setItem(e.target.value)} placeholder="Contoh: Printer Thermal Bluetooth Resi" />
        </Field>
        <Field label="Kategori">
          <Select value={category} onChange={(e) => setCategory(e.target.value as PurchaseCategory)}>
            {PURCHASE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Prioritas">
          <div className="grid grid-cols-3 gap-1.5">
            {PURCHASE_PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={cn(
                  "h-11 rounded-xl border text-sm font-semibold transition",
                  priority === p
                    ? "border-brand-400 bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-100"
                    : "border-line text-ink-2 hover:bg-surface-2",
                )}
              >
                {PURCHASE_PRIORITY_META[p].label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Spesifikasi" hint="Merk, ukuran, tipe" className="sm:col-span-2">
          <Textarea
            value={spec}
            onChange={(e) => setSpec(e.target.value)}
            rows={2}
            placeholder="Contoh: 80mm, USB dan Bluetooth, tanpa tinta"
          />
        </Field>
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <Field label="Jumlah">
            <Input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Satuan">
            <Input value={unit} onChange={(e) => setUnit(e.target.value)} list="purchase-units" />
            <datalist id="purchase-units">
              {PURCHASE_UNITS.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </Field>
        </div>
        <Field label="Harga satuan" required>
          <MoneyInput value={price} onChange={setPrice} />
        </Field>
        <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-brand-50 to-earth-50 px-4 py-3 ring-1 ring-brand-100 sm:col-span-2 dark:from-brand-950 dark:to-earth-800/20 dark:ring-brand-900">
          <span className="text-xs font-semibold text-ink-2">Total pengajuan</span>
          <span className="text-lg font-extrabold text-ink tabular-nums">{fmtCurrency(total)}</span>
        </div>
        <Field label="Alasan dibutuhkan" className="sm:col-span-2">
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="Dipakai untuk apa dan apa akibatnya jika tidak dibeli"
          />
        </Field>
        <Field label="Link referensi harga" className="sm:col-span-2">
          <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="https://shopee.co.id/..." inputMode="url" />
        </Field>
      </fieldset>
    </Modal>
  )
}

/* Detail dan alur keputusan */

const STEPS: PurchaseStatus[] = ["diajukan", "disetujui", "dibeli", "diterima"]

const INV_CATEGORY: Record<PurchaseCategory, ItemCategory> = {
  Peralatan: "Alat Kerja",
  "Perlengkapan habis pakai": "Lainnya",
  "Software / Langganan": "Lainnya",
  Jasa: "Lainnya",
  Transportasi: "Lainnya",
  Lainnya: "Lainnya",
}

export function PurchaseDetail({ purchase, onClose, onEdit }: { purchase: Purchase, onClose: () => void, onEdit: () => void }) {
  const { user, isAdmin, canEdit } = useAuth()
  const confirm = useConfirm()
  const { rows: profiles } = useTable("profiles")
  const { rows: items } = useTable("inventory_items")
  const [note, setNote] = useState(purchase.approver_note)
  const [vendor, setVendor] = useState(purchase.vendor)
  const [actual, setActual] = useState(purchase.actual_total ?? purchaseTotal(purchase))
  const [boughtAt, setBoughtAt] = useState(purchase.purchased_at ?? todayISO())
  const [receipt, setReceipt] = useState<File | null>(null)
  const [toInventory, setToInventory] = useState(purchase.category === "Peralatan" || purchase.category === "Perlengkapan habis pakai")
  const [busy, setBusy] = useState<string | null>(null)
  const [viewReceipt, setViewReceipt] = useState<number | null>(null)

  const p = purchase
  const total = purchaseTotal(p)
  const meta = PURCHASE_STATUS_META[p.status]
  const nameOf = (id: string | null) => profiles.find((x) => x.id === id)?.full_name ?? null
  const proposer = nameOf(p.proposer_id) ?? (p.proposer_name || "Tidak diketahui")
  const decider = nameOf(p.decided_by)
  const stepIdx = STEPS.indexOf(p.status)
  const linkedItem = items.find((i) => i.id === p.inventory_item_id)
  const canManage = isAdmin || (canEdit && p.proposer_id === user?.id)

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    try {
      await fn()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui pengajuan")
    } finally {
      setBusy(null)
    }
  }

  const decide = (status: "disetujui" | "ditolak") =>
    run(status, async () => {
      if (status === "ditolak" && !note.trim()) {
        toast.error("Tulis alasan penolakan di catatan agar pengusul tahu")
        return
      }
      await updateRow(
        "purchases",
        p.id,
        { status, approver_note: note.trim(), decided_by: user?.id ?? null, decided_at: new Date().toISOString() },
        { label: p.item_name, message: `${status === "disetujui" ? "menyetujui" : "menolak"} pengajuan "${p.item_name}"` },
      )
      toast.success(status === "disetujui" ? "Pengajuan disetujui" : "Pengajuan ditolak")
    })

  const markBought = () =>
    run("dibeli", async () => {
      let receiptRef = p.receipt_ref
      if (receipt) {
        const blob = await compressImage(receipt)
        receiptRef = await uploadFile(blob, "dokumen", receipt.name.replace(/\.[^.]+$/, ".jpg"))
        if (p.receipt_ref) await deleteFile(p.receipt_ref)
      }
      await updateRow(
        "purchases",
        p.id,
        { status: "dibeli", vendor: vendor.trim(), actual_total: actual, purchased_at: boughtAt, receipt_ref: receiptRef },
        { label: p.item_name, message: `mencatat pembelian "${p.item_name}" senilai ${fmtCurrency(actual)}` },
      )
      setReceipt(null)
      toast.success("Pembelian dicatat")
    })

  const markReceived = () =>
    run("diterima", async () => {
      let invId = p.inventory_item_id
      if (toInventory && !invId) {
        const max = items.reduce((m, it) => Math.max(m, Number(it.code.replace(/\D/g, "")) || 0), 0)
        const created = await insertRow(
          "inventory_items",
          {
            code: `INV-${String(max + 1).padStart(3, "0")}`,
            name: p.item_name,
            category: INV_CATEGORY[p.category],
            quantity: p.quantity,
            min_stock: 0,
            unit: p.unit,
            condition: "baik",
            location: "Gudang operasional",
            price: Math.round((p.actual_total ?? total) / Math.max(1, p.quantity)),
            notes: `Dari pengadaan ${p.budget_source}. ${p.spec}`.trim(),
          },
          { label: p.item_name, message: `menambahkan "${p.item_name}" ke inventaris dari pengadaan` },
        )
        invId = created.id
      }
      await updateRow(
        "purchases",
        p.id,
        { status: "diterima", received_at: todayISO(), inventory_item_id: invId },
        { label: p.item_name, message: `menerima barang "${p.item_name}"` },
      )
      toast.success(invId && !p.inventory_item_id ? "Diterima dan masuk inventaris" : "Ditandai diterima")
    })

  const reopen = () =>
    run("reopen", async () => {
      await updateRow(
        "purchases",
        p.id,
        { status: "diajukan", decided_by: null, decided_at: null },
        { label: p.item_name, message: `membuka kembali pengajuan "${p.item_name}"` },
      )
      toast.success("Pengajuan dibuka kembali")
    })

  const remove = async () => {
    const ok = await confirm({
      title: "Hapus pengajuan?",
      description: `"${p.item_name}" akan dihapus permanen beserta notanya.`,
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    await run("delete", async () => {
      await deleteRow("purchases", p.id, { label: p.item_name })
      await deleteFile(p.receipt_ref)
      toast.success("Pengajuan dihapus")
      onClose()
    })
  }

  const diff = p.actual_total !== null ? p.actual_total - total : null

  return (
    <Modal open onClose={onClose} size="lg" title={p.item_name} description={`${p.budget_source} | ${p.category}`}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
          <Badge tone={PURCHASE_PRIORITY_META[p.priority].tone}>Prioritas {PURCHASE_PRIORITY_META[p.priority].label.toLowerCase()}</Badge>
          <span className="text-xs text-ink-3">{meta.desc}</span>
        </div>

        {p.status !== "ditolak" ? (
          <ol className="grid grid-cols-4 gap-1.5">
            {STEPS.map((s, i) => (
              <li key={s} className="min-w-0">
                <div className={cn("h-1.5 rounded-full", i <= stepIdx ? "bg-brand-500" : "bg-[var(--line)]")} />
                <p className={cn("mt-1.5 truncate text-[11px] font-semibold", i <= stepIdx ? "text-ink" : "text-ink-3")}>
                  {PURCHASE_STATUS_META[s].label}
                </p>
              </li>
            ))}
          </ol>
        ) : null}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Jumlah", value: `${p.quantity} ${p.unit}` },
            { label: "Harga satuan", value: fmtCurrency(p.unit_price) },
            { label: "Total pengajuan", value: fmtCurrency(total) },
            {
              label: "Realisasi",
              value: p.actual_total !== null ? fmtCurrency(p.actual_total) : "Belum dibeli",
              hint: diff !== null && diff !== 0 ? `${diff < 0 ? "Hemat" : "Lebih"} ${fmtCurrency(Math.abs(diff))}` : undefined,
              good: diff !== null && diff <= 0,
            },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-surface-2 px-3.5 py-3 ring-1 ring-[var(--line)]">
              <p className="text-[11px] font-semibold text-ink-3">{s.label}</p>
              <p className="mt-0.5 text-sm font-extrabold text-ink tabular-nums">{s.value}</p>
              {s.hint ? (
                <p className={cn("text-[11px] font-semibold", s.good ? "text-brand-600 dark:text-brand-300" : "text-rose-600")}>{s.hint}</p>
              ) : null}
            </div>
          ))}
        </div>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-semibold text-ink-3">Pengusul</dt>
            <dd className="mt-1 flex items-center gap-2 font-semibold text-ink">
              <Avatar name={proposer} size="xs" /> {proposer}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold text-ink-3">Diajukan</dt>
            <dd className="mt-1 font-semibold text-ink">{fmtDate(p.created_at, "d MMMM yyyy")}</dd>
          </div>
          {p.spec ? (
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold text-ink-3">Spesifikasi</dt>
              <dd className="mt-1 leading-relaxed text-ink-2">{p.spec}</dd>
            </div>
          ) : null}
          {p.reason ? (
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold text-ink-3">Alasan dibutuhkan</dt>
              <dd className="mt-1 leading-relaxed text-ink-2">{p.reason}</dd>
            </div>
          ) : null}
          {p.vendor || p.purchased_at ? (
            <div>
              <dt className="text-[11px] font-semibold text-ink-3">Dibeli di</dt>
              <dd className="mt-1 font-semibold text-ink">
                {p.vendor || "Tidak dicatat"}
                {p.purchased_at ? <span className="font-normal text-ink-3">, {fmtDate(p.purchased_at, "d MMM yyyy")}</span> : null}
              </dd>
            </div>
          ) : null}
          {p.received_at ? (
            <div>
              <dt className="text-[11px] font-semibold text-ink-3">Diterima</dt>
              <dd className="mt-1 font-semibold text-ink">
                {fmtDate(p.received_at, "d MMM yyyy")}
                {linkedItem ? <span className="font-normal text-ink-3">, masuk inventaris {linkedItem.code}</span> : null}
              </dd>
            </div>
          ) : null}
        </dl>

        {p.approver_note || decider ? (
          <div className="rounded-2xl bg-earth-50 px-4 py-3 ring-1 ring-earth-200 dark:bg-earth-800/20 dark:ring-earth-700/50">
            <p className="text-[11px] font-bold tracking-wide text-earth-700 uppercase dark:text-earth-200">Catatan ketua atau bendahara</p>
            <p className="mt-1 text-sm leading-relaxed text-ink">{p.approver_note || "Tanpa catatan."}</p>
            {decider && p.decided_at ? (
              <p className="mt-1.5 text-[11px] text-ink-3">
                {p.status === "ditolak" ? "Ditolak" : "Disetujui"} oleh {decider}, {fmtDate(p.decided_at, "d MMM yyyy")}
              </p>
            ) : null}
          </div>
        ) : null}

        {p.receipt_ref ? (
          <div>
            <p className="mb-2 text-[11px] font-semibold text-ink-3">Nota pembelian</p>
            <button
              type="button"
              onClick={() => setViewReceipt(0)}
              className="group relative h-28 w-24 overflow-hidden rounded-xl ring-1 ring-[var(--line)]"
            >
              <StoredImage refId={p.receipt_ref} alt="Nota pembelian" className="h-full w-full transition group-hover:scale-105" />
            </button>
            <Lightbox refs={[p.receipt_ref]} index={viewReceipt} onClose={() => setViewReceipt(null)} onIndex={setViewReceipt} />
          </div>
        ) : null}

        {/* Panel aksi sesuai tahap */}
        {isAdmin && p.status === "diajukan" ? (
          <section className="rounded-2xl border border-line p-4">
            <p className="text-sm font-bold text-ink">Keputusan ketua atau bendahara</p>
            <p className="mb-3 text-xs text-ink-3">Catatan akan terlihat oleh pengusul dan ikut tercetak di ekspor RAB.</p>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Contoh: Setuju, beli bersamaan dengan kertas thermal"
            />
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button
                variant="ghost"
                icon={Ban}
                className="text-rose-600"
                loading={busy === "ditolak"}
                onClick={() => void decide("ditolak")}
              >
                Tolak
              </Button>
              <Button icon={CircleCheck} loading={busy === "disetujui"} onClick={() => void decide("disetujui")}>
                Setujui
              </Button>
            </div>
          </section>
        ) : null}

        {canEdit && (p.status === "disetujui" || p.status === "dibeli") ? (
          <section className="rounded-2xl border border-line p-4">
            <p className="text-sm font-bold text-ink">{p.status === "disetujui" ? "Catat pembelian" : "Perbarui catatan pembelian"}</p>
            <p className="mb-3 text-xs text-ink-3">Isi harga yang benar-benar dibayar agar selisih dengan RAB terlihat.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Toko atau vendor">
                <Input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Shopee, Tokopedia, toko" />
              </Field>
              <Field label="Total dibayar">
                <MoneyInput value={actual} onChange={setActual} />
              </Field>
              <Field label="Tanggal beli">
                <Input type="date" value={boughtAt} onChange={(e) => setBoughtAt(e.target.value)} />
              </Field>
            </div>
            <div className="mt-3">
              {receipt ? (
                <div className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5 ring-1 ring-[var(--line)]">
                  <ReceiptText className="h-4 w-4 text-ink-3" />
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{receipt.name}</p>
                  <Button size="sm" variant="ghost" onClick={() => setReceipt(null)}>
                    Ganti
                  </Button>
                </div>
              ) : (
                <FileDrop
                  compact
                  accept="image/*"
                  onFiles={(f) => setReceipt(f[0] ?? null)}
                  hint={p.receipt_ref ? "Ganti foto nota" : "Foto nota atau bukti transfer (opsional)"}
                />
              )}
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button
                variant={p.status === "dibeli" ? "secondary" : "primary"}
                icon={ShoppingBag}
                loading={busy === "dibeli"}
                onClick={() => void markBought()}
              >
                {p.status === "dibeli" ? "Simpan perubahan" : "Tandai sudah dibeli"}
              </Button>
            </div>
          </section>
        ) : null}

        {canEdit && p.status === "dibeli" ? (
          <section className="rounded-2xl border border-line p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-sm font-bold text-ink">Barang sudah datang?</p>
                <p className="text-xs text-ink-3">Tandai diterima. Barang fisik bisa langsung masuk ke Inventaris.</p>
              </div>
              {!p.inventory_item_id ? (
                <span className="flex items-center gap-2 text-xs font-semibold text-ink-2">
                  <Switch checked={toInventory} onChange={setToInventory} label="Masukkan ke inventaris" />
                  Masuk inventaris
                </span>
              ) : null}
              <Button icon={PackageCheck} loading={busy === "diterima"} onClick={() => void markReceived()}>
                Tandai diterima
              </Button>
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {p.ref_url ? (
            <LinkButton href={p.ref_url} external size="sm" variant="soft" icon={ExternalLink}>
              Referensi harga
            </LinkButton>
          ) : null}
          <div className="ml-auto flex flex-wrap gap-2">
            {isAdmin && p.status !== "diajukan" ? (
              <Button size="sm" variant="ghost" icon={Undo2} loading={busy === "reopen"} onClick={() => void reopen()}>
                Buka kembali
              </Button>
            ) : null}
            {canManage ? (
              <>
                <Button size="sm" variant="ghost" icon={Pencil} onClick={onEdit}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" icon={Trash} className="text-rose-600" onClick={() => void remove()}>
                  Hapus
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  )
}

/* Impor RAB dari CSV */

function sourceFromTitle(title: string) {
  const m = title.match(/(pertamuda|hibah|inkubasi|kas|dana|anggaran)[\w\s]*?\d{4}/i)
  if (m) return m[0].replace(/^\w/, (c) => c.toUpperCase()).trim()
  const year = title.match(/20\d{2}/)
  return year ? `RAB ${year[0]}` : "RAB baru"
}

export function ImportRabModal({ onClose }: { onClose: () => void }) {
  const { rows: profiles } = useTable("profiles")
  const { rows: existing } = useTable("purchases")
  const [fileName, setFileName] = useState("")
  const [text, setText] = useState("")
  const [source, setSource] = useState("")
  const [skipDup, setSkipDup] = useState(true)
  const [saving, setSaving] = useState(false)

  const result: RabParseResult | null = useMemo(
    () => (text ? parseRAB(text, profiles, source.trim() || "RAB") : null),
    [text, profiles, source],
  )
  const dupKey = (s: string, n: string) => `${s.toLowerCase()}|${n.toLowerCase()}`
  const existingKeys = useMemo(() => new Set(existing.map((e) => dupKey(e.budget_source, e.item_name))), [existing])
  const rows = result?.rows ?? []
  const dups = rows.filter((r) => existingKeys.has(dupKey(r.budget_source, r.item_name)))
  const toImport = skipDup ? rows.filter((r) => !existingKeys.has(dupKey(r.budget_source, r.item_name))) : rows
  const total = toImport.reduce((s, r) => s + r.quantity * r.unit_price, 0)

  const pick = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    if (!/\.(csv|txt)$/i.test(f.name) && f.type !== "text/csv") {
      toast.error("Gunakan file CSV. Di Google Sheets pilih File, Download, lalu Comma Separated Values.")
      return
    }
    const t = await f.text()
    setFileName(f.name)
    setText(t)
    const title =
      t
        .split(/\r?\n/)[0]
        ?.replace(/^\uFEFF/, "")
        .split(",")[0]
        ?.replace(/"/g, "") ?? ""
    setSource((cur) => cur || sourceFromTitle(title))
  }

  const run = async () => {
    if (!toImport.length) return toast.error("Tidak ada baris baru untuk diimpor")
    setSaving(true)
    try {
      await insertRows("purchases", toImport, {
        label: source,
        message: `mengimpor ${toImport.length} pengajuan dari RAB "${source}" senilai ${fmtCurrency(total)}`,
      })
      toast.success(`${toImport.length} pengajuan diimpor`)
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengimpor")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title="Impor RAB dari CSV"
      description="Unduh sheet RAB sebagai CSV (Google Sheets: File, Download, Comma Separated Values), lalu unggah di sini. Baris contoh dilewati otomatis."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button icon={FileSpreadsheet} onClick={() => void run()} loading={saving} disabled={!toImport.length}>
            Impor {toImport.length ? `${toImport.length} baris` : ""}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FileDrop
          accept=".csv,text/csv"
          onFiles={(f) => void pick(f)}
          hint={fileName ? `Terpilih: ${fileName}` : "File .csv dari spreadsheet RAB"}
        />

        {result?.error ? (
          <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:ring-rose-900">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {result.error}
          </p>
        ) : null}

        {result && !result.error ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field label="Simpan dengan sumber anggaran" hint={result.title ? `Judul file: ${result.title}` : undefined}>
                <Input value={source} onChange={(e) => setSource(e.target.value)} />
              </Field>
              <div className="flex gap-4 rounded-2xl bg-surface-2 px-4 py-2.5 ring-1 ring-[var(--line)]">
                <div>
                  <p className="text-[11px] text-ink-3">Baris</p>
                  <p className="text-sm font-extrabold text-ink tabular-nums">{toImport.length}</p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-3">Total</p>
                  <p className="text-sm font-extrabold text-ink tabular-nums">{fmtCurrency(total)}</p>
                </div>
              </div>
            </div>

            {dups.length ? (
              <div className="flex items-center gap-3 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
                <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1">{dups.length} baris sudah ada dengan nama dan sumber anggaran yang sama.</span>
                <Switch checked={skipDup} onChange={setSkipDup} label="Lewati duplikat" />
                <span className="font-semibold">Lewati</span>
              </div>
            ) : null}
            {result.unmatched.length ? (
              <p className="rounded-xl bg-surface-2 px-3 py-2.5 text-xs text-ink-2 ring-1 ring-[var(--line)]">
                Nama pengusul belum terdaftar sebagai anggota: <b>{result.unmatched.join(", ")}</b>. Nama tetap disimpan apa adanya.
              </p>
            ) : null}

            <div className="scroll-thin max-h-[42vh] overflow-auto rounded-2xl ring-1 ring-[var(--line)]">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="sticky top-0 bg-surface-2 text-[11px] text-ink-3">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Barang</th>
                    <th className="px-3 py-2 font-semibold">Kategori</th>
                    <th className="px-3 py-2 text-right font-semibold">Jumlah</th>
                    <th className="px-3 py-2 text-right font-semibold">Total</th>
                    <th className="px-3 py-2 font-semibold">Prioritas</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {rows.map((r, i) => {
                    const dup = existingKeys.has(dupKey(r.budget_source, r.item_name))
                    return (
                      <tr key={i} className={cn(dup && skipDup && "opacity-40")}>
                        <td className="px-3 py-2">
                          <p className="font-semibold text-ink">{r.item_name}</p>
                          <p className="text-[11px] text-ink-3">{r.proposer_name || "Tanpa pengusul"}</p>
                        </td>
                        <td className="px-3 py-2 text-ink-2">{r.category}</td>
                        <td className="px-3 py-2 text-right text-ink-2 tabular-nums">
                          {r.quantity} {r.unit}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-ink tabular-nums">
                          {fmtCurrency(r.quantity * r.unit_price)}
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={PURCHASE_PRIORITY_META[r.priority].tone}>{PURCHASE_PRIORITY_META[r.priority].label}</Badge>
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={PURCHASE_STATUS_META[r.status].tone}>
                            {dup ? "Duplikat" : PURCHASE_STATUS_META[r.status].label}
                          </Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {result.skipped ? <p className="text-[11px] text-ink-3">{result.skipped} baris contoh dilewati.</p> : null}
          </>
        ) : null}
      </div>
    </Modal>
  )
}
