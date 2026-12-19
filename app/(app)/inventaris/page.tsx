"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import {
  ArrowRightLeft,
  Boxes,
  Ellipsis,
  FileDown,
  HandCoins,
  Package,
  PackageOpen,
  Pencil,
  Plus,
  QrCode,
  TrendingUp,
  Trash,
  TriangleAlert,
  Undo2,
  MessageCircle,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { deleteRow, updateRow, useTable } from "@/lib/store"
import { availableQty, borrowedQty, isLowStock, isOverdueLoan } from "@/lib/insights"
import { CONDITION_META, ITEM_CATEGORIES } from "@/lib/constants"
import type { InventoryItem, ItemCategory } from "@/lib/types"
import { cn, downloadFile, dueLabel, fmtCompactCurrency, fmtCurrency, fmtDate, pct, toCSV } from "@/lib/utils"
import { ItemForm, LoanForm, QRModal } from "@/components/features/InventoryForms"
import { loanReminder, waLink } from "@/lib/wa"
import { StatCard } from "@/components/features/StatCard"
import { Bars, ChartCard, useChartTheme } from "@/components/charts/Charts"
import { Dropdown, MenuItem, useConfirm } from "@/components/ui/overlay"
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  LinkButton,
  PageHeader,
  Progress,
  SearchInput,
  Segmented,
  Skeleton,
  Switch,
} from "@/components/ui/primitives"
import { useQuickAdd } from "@/lib/quickAdd"

export default function InventarisPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[600px] rounded-3xl" />}>
      <Inventaris />
    </Suspense>
  )
}

type Modal =
  | { kind: "none" }
  | { kind: "item", item: InventoryItem | null }
  | { kind: "loan", item: InventoryItem }
  | { kind: "qr", item: InventoryItem }

function Inventaris() {
  const { canEdit, user } = useAuth()
  const confirm = useConfirm()
  const params = useSearchParams()
  const router = useRouter()
  const items = useTable("inventory_items")
  const loans = useTable("inventory_loans")
  const profiles = useTable("profiles")
  const [tab, setTab] = useState<"barang" | "peminjaman">(params.get("tab") === "peminjaman" ? "peminjaman" : "barang")
  const [q, setQ] = useState("")
  const [cat, setCat] = useState<"semua" | ItemCategory>("semua")
  const [lowOnly, setLowOnly] = useState(false)
  const [loanView, setLoanView] = useState<"aktif" | "riwayat">("aktif")
  const [modal, setModal] = useState<Modal>({ kind: "none" })
  useQuickAdd("barang", () => canEdit && setModal({ kind: "item", item: null }))
  const highlight = params.get("item")
  const chart = useChartTheme()

  useEffect(() => {
    if (!highlight || items.loading) return
    const el = document.getElementById(window.innerWidth < 768 ? `m-item-${highlight}` : `item-${highlight}`)
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [highlight, items.loading])

  const nameOf = (id: string | null) => profiles.rows.find((p) => p.id === id)?.full_name ?? "Tidak diketahui"
  const itemOf = (id: string) => items.rows.find((i) => i.id === id)

  const summary = useMemo(() => {
    const total = items.rows.reduce((s, i) => s + i.quantity, 0)
    const value = items.rows.reduce((s, i) => s + i.quantity * i.price, 0)
    const low = items.rows.filter((i) => isLowStock(i, loans.rows))
    const active = loans.rows.filter((l) => !l.returned_at)
    return {
      skus: items.rows.length,
      total,
      value,
      low: low.length,
      active: active.length,
      overdue: active.filter(isOverdueLoan).length,
      borrowedUnits: active.reduce((s, l) => s + l.quantity, 0),
    }
  }, [items.rows, loans.rows])

  const perCategory = useMemo(
    () =>
      ITEM_CATEGORIES.map((c) => {
        const list = items.rows.filter((i) => i.category === c)
        const value = list.reduce((s, i) => s + i.quantity * i.price, 0)
        return {
          label: c,
          unit: list.reduce((s, i) => s + i.quantity, 0),
          _meta: `${list.length} jenis barang, nilai ${fmtCompactCurrency(value)}`,
        }
      }).filter((r) => r.unit > 0),
    [items.rows],
  )

  const stockVsMin = useMemo(() => {
    const rows = [...items.rows]
      .map((i) => {
        const avail = availableQty(i, loans.rows)
        const borrowed = borrowedQty(i.id, loans.rows)
        const short = Math.max(0, i.min_stock - avail)
        return {
          label: i.name.length > 22 ? `${i.name.slice(0, 21)}..` : i.name,
          _range: `${i.code} ${i.name}`,
          siap: avail,
          minimum: i.min_stock,
          low: avail <= i.min_stock,
          short,
          cost: short * i.price,
          _meta: `Total ${i.quantity} ${i.unit}, dipinjam ${borrowed}${i.condition !== "baik" ? `, kondisi ${CONDITION_META[i.condition].label.toLowerCase()}` : ""}${short ? `. Kurang ${short} ${i.unit} dari batas minimum.` : "."}`,
        }
      })
      .sort((a, b) => a.siap - a.minimum - (b.siap - b.minimum))
    return {
      rows,
      safe: rows.filter((r) => !r.low).length,
      low: rows.filter((r) => r.low).length,
      shortUnits: rows.reduce((s, r) => s + r.short, 0),
      cost: rows.reduce((s, r) => s + r.cost, 0),
    }
  }, [items.rows, loans.rows])

  const topBorrowed = useMemo(() => {
    const counts = new Map<string, number>()
    loans.rows.forEach((l) => counts.set(l.item_id, (counts.get(l.item_id) ?? 0) + 1))
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, n]) => ({ item: itemOf(id), n }))
      .filter((r) => r.item)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loans.rows, items.rows])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return items.rows
      .filter((i) => cat === "semua" || i.category === cat)
      .filter((i) => !lowOnly || isLowStock(i, loans.rows))
      .filter(
        (i) =>
          !term || i.name.toLowerCase().includes(term) || i.code.toLowerCase().includes(term) || i.location.toLowerCase().includes(term),
      )
      .sort((a, b) => a.code.localeCompare(b.code))
  }, [items.rows, loans.rows, q, cat, lowOnly])

  const loanList = useMemo(() => {
    const list = loans.rows.filter((l) => (loanView === "aktif" ? !l.returned_at : !!l.returned_at))
    return list.sort((a, b) =>
      loanView === "aktif" ? a.due_date.localeCompare(b.due_date) : (b.returned_at ?? "").localeCompare(a.returned_at ?? ""),
    )
  }, [loans.rows, loanView])

  const removeItem = async (item: InventoryItem) => {
    const ok = await confirm({
      title: "Hapus barang?",
      description: `${item.name} beserta riwayat peminjamannya akan dihapus.`,
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("inventory_items", item.id, { label: item.name })
      toast.success("Barang dihapus")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  const returnLoan = async (id: string) => {
    const l = loans.rows.find((x) => x.id === id)
    if (!l) return
    const it = itemOf(l.item_id)
    try {
      await updateRow(
        "inventory_loans",
        id,
        { returned_at: new Date().toISOString() },
        { label: it?.name ?? "barang", message: `mencatat pengembalian "${it?.name ?? "barang"}"` },
      )
      toast.success("Barang sudah dikembalikan")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mencatat pengembalian")
    }
  }

  const exportCSV = () => {
    const rows = items.rows.map((i) => ({
      kode: i.code,
      nama: i.name,
      kategori: i.category,
      jumlah: i.quantity,
      dipinjam: borrowedQty(i.id, loans.rows),
      siap_pakai: availableQty(i, loans.rows),
      stok_minimum: i.min_stock,
      satuan: i.unit,
      kondisi: CONDITION_META[i.condition].label,
      lokasi: i.location,
      harga_satuan: i.price,
      catatan: i.notes,
    }))
    downloadFile("inventaris-aio-tech.csv", "\ufeff" + toCSV(rows), "text/csv")
  }

  const itemActions = (it: InventoryItem) => (
    <Dropdown
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label={`Aksi untuk ${it.name}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink"
        >
          <Ellipsis className="h-4 w-4" />
        </button>
      )}
    >
      {(close) => (
        <>
          {canEdit ? (
            <MenuItem
              icon={<ArrowRightLeft className="h-4 w-4" />}
              onClick={() => {
                close()
                setModal({ kind: "loan", item: it })
              }}
            >
              Pinjamkan
            </MenuItem>
          ) : null}
          <MenuItem
            icon={<QrCode className="h-4 w-4" />}
            onClick={() => {
              close()
              setModal({ kind: "qr", item: it })
            }}
          >
            QR code
          </MenuItem>
          {canEdit ? (
            <>
              <MenuItem
                icon={<Pencil className="h-4 w-4" />}
                onClick={() => {
                  close()
                  setModal({ kind: "item", item: it })
                }}
              >
                Edit
              </MenuItem>
              <MenuItem
                danger
                icon={<Trash className="h-4 w-4" />}
                onClick={() => {
                  close()
                  void removeItem(it)
                }}
              >
                Hapus
              </MenuItem>
            </>
          ) : null}
        </>
      )}
    </Dropdown>
  )

  const switchTab = (t: "barang" | "peminjaman") => {
    setTab(t)
    router.replace(t === "peminjaman" ? "/inventaris?tab=peminjaman" : "/inventaris")
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operasional"
        title="Inventaris"
        description="Pantau stok komponen dan alat kerja, catat siapa yang meminjam, dan dapatkan peringatan sebelum stok habis. Setiap barang punya QR code untuk dicek cepat lewat HP."
        actions={
          <>
            <Button variant="secondary" icon={FileDown} onClick={exportCSV}>
              Ekspor Excel
            </Button>
            {canEdit ? (
              <Button icon={Plus} onClick={() => setModal({ kind: "item", item: null })}>
                Tambah barang
              </Button>
            ) : null}
          </>
        }
      />

      <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard index={0} icon={Boxes} label="Total unit barang" value={summary.total} deltaLabel={`${summary.skus} jenis barang`} />
        <StatCard
          index={1}
          icon={HandCoins}
          label="Estimasi nilai aset"
          value={fmtCompactCurrency(summary.value)}
          deltaLabel={fmtCurrency(summary.value)}
          tone="brown"
        />
        <StatCard
          index={2}
          icon={TriangleAlert}
          label="Stok menipis"
          value={summary.low}
          delta={summary.low ? -1 : 0}
          deltaLabel={summary.low ? "Perlu segera ditambah" : "Semua stok aman"}
        />
        <StatCard
          index={3}
          icon={ArrowRightLeft}
          label="Sedang dipinjam"
          value={summary.active}
          delta={summary.overdue ? -1 : 0}
          deltaLabel={summary.overdue ? `${summary.overdue} terlambat dikembalikan` : `${summary.borrowedUnits} unit di luar gudang`}
        />
      </section>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <ChartCard
          icon={Package}
          title="Jumlah unit per kategori"
          subtitle="Membantu melihat komponen mana yang paling banyak disimpan"
          table={{ columns: ["Kategori", "Unit", "Keterangan"], rows: perCategory.map((r) => [r.label, r.unit, r._meta]) }}
          insight={
            perCategory.length ? (
              <>
                Kategori terbesar adalah <b className="text-ink">{[...perCategory].sort((a, b) => b.unit - a.unit)[0].label}</b>. Pastikan
                komponen energi seperti baterai dan panel surya cukup untuk setiap rencana instalasi, karena keduanya paling sering menjadi
                penyebab unit berhenti.
              </>
            ) : null
          }
        >
          <Bars
            data={perCategory}
            series={[{ key: "unit", name: "Unit" }]}
            horizontal
            height={Math.max(180, perCategory.length * 42)}
            valueLabels
            unit="unit"
          />
        </ChartCard>

        <Card className="p-5 sm:p-6">
          <CardHeader icon={TrendingUp} title="Paling sering dipinjam" subtitle="Berdasarkan seluruh riwayat peminjaman" />
          <ol className="mt-5 space-y-3">
            {topBorrowed.map((r, i) => (
              <li key={r.item!.id} className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-2 text-xs font-extrabold text-ink-2">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{r.item!.name}</p>
                  <Progress value={pct(r.n, topBorrowed[0].n)} className="mt-1.5" tone={i === 0 ? "brown" : "green"} />
                </div>
                <span className="text-xs font-bold text-ink-2 tabular-nums">{r.n}x</span>
              </li>
            ))}
            {topBorrowed.length === 0 ? <p className="text-sm text-ink-3">Belum ada riwayat peminjaman.</p> : null}
          </ol>
        </Card>
      </div>

      <ChartCard
        className="mb-6"
        icon={TriangleAlert}
        title="Stok siap pakai dibanding batas minimum"
        subtitle="Diurutkan dari yang paling kritis. Batang merah berarti stok sudah di bawah atau sama dengan batas minimum"
        stats={[
          { label: "Stok aman", value: `${stockVsMin.safe} barang`, tone: "good" },
          { label: "Perlu ditambah", value: `${stockVsMin.low} barang`, tone: stockVsMin.low ? "bad" : "good" },
          { label: "Kekurangan", value: `${stockVsMin.shortUnits} unit`, hint: "untuk mencapai batas minimum" },
          { label: "Estimasi biaya", value: fmtCompactCurrency(stockVsMin.cost), hint: "untuk menutup kekurangan" },
        ]}
        table={{
          columns: ["Barang", "Siap pakai", "Minimum", "Kekurangan", "Estimasi biaya"],
          rows: stockVsMin.rows.map((r) => [r._range, r.siap, r.minimum, r.short, fmtCurrency(r.cost)]),
        }}
        insight={
          stockVsMin.low ? (
            <>
              <b className="text-ink">{stockVsMin.low} barang</b> perlu segera ditambah. Butuh sekitar{" "}
              <b className="text-ink">{stockVsMin.shortUnits} unit</b> dengan estimasi biaya{" "}
              <b className="text-ink">{fmtCurrency(stockVsMin.cost)}</b> untuk kembali ke batas aman. Prioritaskan barang di urutan teratas.
            </>
          ) : (
            "Semua barang berada di atas batas minimum."
          )
        }
      >
        <Bars
          data={stockVsMin.rows}
          series={[
            { key: "siap", name: "Siap pakai" },
            { key: "minimum", name: "Batas minimum", color: chart.neutral },
          ]}
          horizontal
          height={Math.max(260, stockVsMin.rows.length * 46)}
          unit="unit"
          valueLabels
          categoryWidth={150}
          labelZero
          cellColor={(row, key) => (key === "siap" && row.low ? chart.critical : undefined)}
        />
      </ChartCard>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={switchTab}
          options={[
            { value: "barang", label: `Daftar barang (${items.rows.length})` },
            { value: "peminjaman", label: `Peminjaman (${summary.active})` },
          ]}
        />
        {tab === "peminjaman" ? (
          <Segmented
            value={loanView}
            onChange={setLoanView}
            options={[
              { value: "aktif", label: "Sedang dipinjam" },
              { value: "riwayat", label: "Riwayat" },
            ]}
          />
        ) : null}
      </div>

      {tab === "barang" ? (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 2xl:flex-row 2xl:items-center">
            <SearchInput value={q} onChange={setQ} placeholder="Cari nama, kode, atau lokasi" className="flex-1" />
            <div className="scroll-thin flex gap-1.5 overflow-x-auto">
              {(["semua", ...ITEM_CATEGORIES] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition",
                    cat === c ? "bg-brand-700 text-white" : "bg-surface-2 text-ink-2 hover:text-ink",
                  )}
                >
                  {c === "semua" ? "Semua" : c}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold whitespace-nowrap text-ink-2">
              <Switch checked={lowOnly} onChange={setLowOnly} label="Stok menipis saja" /> Stok menipis
            </label>
          </div>

          {items.loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={PackageOpen} title="Tidak ada barang" description="Ubah filter atau tambahkan barang baru." />
          ) : (
            <>
              <ul className="divide-line divide-y md:hidden">
                {filtered.map((it) => {
                  const avail = availableQty(it, loans.rows)
                  const low = isLowStock(it, loans.rows)
                  return (
                    <li key={it.id} id={`m-item-${it.id}`} className={cn("p-4", highlight === it.id && "bg-brand-50 dark:bg-brand-950/50")}>
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-earth-50 text-earth-600 dark:bg-earth-800/40 dark:text-earth-100">
                          <Package className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-snug font-bold text-ink">{it.name}</p>
                          <p className="mt-0.5 text-xs text-ink-3">
                            {it.code} <span className="mx-1 text-ink-3/50">|</span> {it.category}
                          </p>
                        </div>
                        {itemActions(it)}
                      </div>
                      <div className="mt-3 flex items-baseline justify-between gap-2">
                        <span className={cn("text-sm font-extrabold tabular-nums", low ? "text-rose-600 dark:text-rose-300" : "text-ink")}>
                          {avail}
                          <span className="text-xs font-semibold text-ink-3">
                            {" "}
                            dari {it.quantity} {it.unit} siap pakai
                          </span>
                        </span>
                        {low ? <Badge tone="red">Menipis</Badge> : null}
                      </div>
                      <Progress value={pct(avail, it.quantity)} tone={low ? "red" : "green"} className="mt-1.5" />
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-3">
                        <Badge tone={CONDITION_META[it.condition].tone} dot>
                          {CONDITION_META[it.condition].label}
                        </Badge>
                        <span>{it.location || "Lokasi belum dicatat"}</span>
                        <span className="ml-auto font-semibold text-ink tabular-nums">{fmtCompactCurrency(it.price * it.quantity)}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <div className="scroll-thin hidden overflow-x-auto md:block">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="bg-surface-2 text-[11px] font-bold tracking-wider text-ink-3 uppercase">
                    <tr>
                      <th className="px-5 py-3">Barang</th>
                      <th className="px-4 py-3">Stok siap pakai</th>
                      <th className="px-4 py-3">Kondisi</th>
                      <th className="px-4 py-3">Lokasi</th>
                      <th className="px-4 py-3 text-right">Nilai</th>
                      <th className="w-14 px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((it) => {
                      const avail = availableQty(it, loans.rows)
                      const borrowed = borrowedQty(it.id, loans.rows)
                      const low = isLowStock(it, loans.rows)
                      return (
                        <tr
                          key={it.id}
                          id={`item-${it.id}`}
                          className={cn(
                            "border-t border-line transition hover:bg-surface-2/60",
                            highlight === it.id && "bg-brand-50 ring-2 ring-brand-300 ring-inset dark:bg-brand-950/50",
                          )}
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-earth-50 text-earth-600 dark:bg-earth-800/40 dark:text-earth-100">
                                <Package className="h-5 w-5" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-ink">{it.name}</p>
                                <p className="text-xs text-ink-3">
                                  {it.code} <span className="mx-1 text-ink-3/50">|</span> {it.category}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="w-44">
                              <div className="mb-1.5 flex items-baseline justify-between">
                                <span
                                  className={cn(
                                    "text-sm font-extrabold tabular-nums",
                                    low ? "text-rose-600 dark:text-rose-300" : "text-ink",
                                  )}
                                >
                                  {avail}
                                  <span className="text-xs font-semibold text-ink-3">
                                    {" "}
                                    dari {it.quantity} {it.unit}
                                  </span>
                                </span>
                                {low ? (
                                  <Badge tone="red">Menipis</Badge>
                                ) : borrowed ? (
                                  <span className="text-[11px] text-ink-3">{borrowed} dipinjam</span>
                                ) : null}
                              </div>
                              <Progress value={pct(avail, it.quantity)} tone={low ? "red" : "green"} />
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge tone={CONDITION_META[it.condition].tone} dot>
                              {CONDITION_META[it.condition].label}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5 text-ink-2">{it.location || "Belum dicatat"}</td>
                          <td className="px-4 py-3.5 text-right font-semibold text-ink tabular-nums">
                            {fmtCompactCurrency(it.price * it.quantity)}
                          </td>
                          <td className="px-4 py-3.5">{itemActions(it)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {loanList.length === 0 ? (
            <EmptyState
              icon={ArrowRightLeft}
              title={loanView === "aktif" ? "Tidak ada barang yang sedang dipinjam" : "Belum ada riwayat"}
              description="Peminjaman dicatat dari menu aksi di daftar barang."
            />
          ) : (
            <div className="divide-line divide-y">
              {loanList.map((l) => {
                const it = itemOf(l.item_id)
                const late = isOverdueLoan(l)
                return (
                  <div
                    key={l.id}
                    className={cn("flex flex-col gap-3 p-4 sm:flex-row sm:items-center", late && "bg-rose-50/50 dark:bg-rose-950/20")}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar name={nameOf(l.borrower_id)} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">
                          {it?.name ?? "Barang terhapus"}{" "}
                          <span className="font-semibold text-ink-3">
                            x{l.quantity} {it?.unit}
                          </span>
                        </p>
                        <p className="truncate text-xs text-ink-3">
                          {nameOf(l.borrower_id)}
                          {l.purpose ? (
                            <>
                              <span className="mx-1 text-ink-3/50">|</span>
                              {l.purpose}
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs sm:justify-end">
                      <div className="text-ink-3">
                        <p>Dipinjam {fmtDate(l.loan_date, "d MMM")}</p>
                        <p className={cn(late && "font-bold text-rose-600 dark:text-rose-300")}>
                          {l.returned_at ? `Kembali ${fmtDate(l.returned_at, "d MMM yyyy")}` : `Kembali ${fmtDate(l.due_date, "d MMM")}`}
                        </p>
                      </div>
                      {l.returned_at ? (
                        <Badge tone="green">Dikembalikan</Badge>
                      ) : (
                        <>
                          <Badge tone={late ? "red" : "blue"}>{late ? dueLabel(l.due_date) : dueLabel(l.due_date)}</Badge>
                          <LinkButton
                            href={waLink(
                              profiles.rows.find((p) => p.id === l.borrower_id)?.phone,
                              loanReminder(
                                l,
                                it?.name ?? "barang",
                                it?.unit ?? "",
                                nameOf(l.borrower_id),
                                user?.full_name ?? "Tim Operasional",
                                late,
                              ),
                            )}
                            external
                            size="icon"
                            variant="ghost"
                            aria-label="Ingatkan lewat WhatsApp"
                            title="Ingatkan lewat WhatsApp"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </LinkButton>
                          {canEdit ? (
                            <Button size="sm" variant="soft" icon={Undo2} onClick={() => void returnLoan(l.id)}>
                              Kembalikan
                            </Button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      )}

      {modal.kind === "item" ? <ItemForm open onClose={() => setModal({ kind: "none" })} item={modal.item} /> : null}
      {modal.kind === "loan" ? <LoanForm open onClose={() => setModal({ kind: "none" })} item={modal.item} /> : null}
      {modal.kind === "qr" ? <QRModal open onClose={() => setModal({ kind: "none" })} item={modal.item} /> : null}
    </div>
  )
}
