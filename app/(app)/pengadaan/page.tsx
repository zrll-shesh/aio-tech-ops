"use client"

import { Suspense, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { motion } from "motion/react"
import {
  ArrowDownWideNarrow,
  ChartPie,
  CircleDollarSign,
  ClipboardList,
  FileDown,
  FileUp,
  Hourglass,
  Plus,
  ReceiptText,
  Scale,
  ShoppingCart,
  Wallet,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { useTable } from "@/lib/store"
import { useQuickAdd } from "@/lib/quickAdd"
import { toRabCSV } from "@/lib/rab"
import {
  DOT_CLASS,
  PURCHASE_CATEGORIES,
  PURCHASE_PRIORITIES,
  PURCHASE_PRIORITY_META,
  PURCHASE_STATUSES,
  PURCHASE_STATUS_META,
} from "@/lib/constants"
import type { Purchase, PurchaseCategory, PurchaseStatus } from "@/lib/types"
import { cn, downloadFile, fmtCompactCurrency, fmtCurrency, fmtDate, pct, todayISO } from "@/lib/utils"
import { StatCard } from "@/components/features/StatCard"
import { ImportRabModal, PurchaseDetail, PurchaseForm, purchaseTotal } from "@/components/features/PurchaseForms"
import { Bars, ChartCard, Donut, DonutLegend, useChartTheme } from "@/components/charts/Charts"
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, PageHeader, SearchInput, Select, Skeleton } from "@/components/ui/primitives"

type Sort = "baru" | "nilai" | "prioritas"

export default function PengadaanPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] rounded-3xl" />}>
      <PengadaanContent />
    </Suspense>
  )
}

function PengadaanContent() {
  const params = useSearchParams()
  const { canEdit } = useAuth()
  const purchases = useTable("purchases")
  const profiles = useTable("profiles")
  const chart = useChartTheme()

  const sources = useMemo(() => {
    const map = new Map<string, number>()
    purchases.rows.forEach((p) => map.set(p.budget_source, (map.get(p.budget_source) ?? 0) + purchaseTotal(p)))
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s)
  }, [purchases.rows])

  const [source, setSource] = useState<string>("semua")
  const [status, setStatus] = useState<"semua" | PurchaseStatus>((params.get("status") as PurchaseStatus | null) ?? "semua")
  const [category, setCategory] = useState<"semua" | PurchaseCategory>("semua")
  const [q, setQ] = useState("")
  const [sort, setSort] = useState<Sort>("baru")
  const [form, setForm] = useState<{ open: boolean, purchase: Purchase | null }>({ open: false, purchase: null })
  const [detailId, setDetailId] = useState<string | null>(params.get("open"))
  const [importOpen, setImportOpen] = useState(false)

  useQuickAdd("pengadaan", () => canEdit && setForm({ open: true, purchase: null }))

  const nameOf = (p: Purchase) => profiles.rows.find((x) => x.id === p.proposer_id)?.full_name ?? (p.proposer_name || "Tanpa nama")

  const scoped = useMemo(() => purchases.rows.filter((p) => source === "semua" || p.budget_source === source), [purchases.rows, source])

  const stats = useMemo(() => {
    const sum = (list: Purchase[]) => list.reduce((s, p) => s + purchaseTotal(p), 0)
    const active = scoped.filter((p) => p.status !== "ditolak")
    const approved = scoped.filter((p) => ["disetujui", "dibeli", "diterima"].includes(p.status))
    const bought = scoped.filter((p) => p.actual_total !== null && (p.status === "dibeli" || p.status === "diterima"))
    const pending = scoped.filter((p) => p.status === "diajukan")
    const plannedBought = sum(bought)
    const actual = bought.reduce((s, p) => s + (p.actual_total ?? 0), 0)
    const byStatus = PURCHASE_STATUSES.map((s) => {
      const list = scoped.filter((p) => p.status === s)
      return { status: s, count: list.length, value: sum(list) }
    })
    return {
      total: sum(scoped),
      count: scoped.length,
      proposers: new Set(scoped.map((p) => p.proposer_id ?? p.proposer_name)).size,
      activeTotal: sum(active),
      approved: sum(approved),
      approvedCount: approved.length,
      actual,
      plannedBought,
      saving: plannedBought - actual,
      pending: pending.length,
      pendingValue: sum(pending),
      waitingBuy: scoped.filter((p) => p.status === "disetujui"),
      byStatus,
    }
  }, [scoped])

  const byCategory = useMemo(() => {
    const rows = PURCHASE_CATEGORIES.map((c) => {
      const list = scoped.filter((p) => p.category === c && p.status !== "ditolak")
      const bought = list.filter((p) => p.actual_total !== null)
      return {
        name: c,
        value: list.reduce((s, p) => s + purchaseTotal(p), 0),
        count: list.length,
        rencana: Math.round(bought.reduce((s, p) => s + purchaseTotal(p), 0) / 1000),
        realisasi: Math.round(bought.reduce((s, p) => s + (p.actual_total ?? 0), 0) / 1000),
      }
    }).filter((r) => r.value > 0)
    return rows.sort((a, b) => b.value - a.value)
  }, [scoped])

  const donutData = byCategory.map((c, i) => ({
    name: c.name,
    value: Math.round(c.value / 1000),
    color: i < chart.series.length ? chart.series[i] : chart.neutral,
  }))

  const priorityRows = PURCHASE_PRIORITIES.map((p) => {
    const list = scoped.filter((x) => x.priority === p && x.status !== "ditolak")
    return {
      label: PURCHASE_PRIORITY_META[p].label,
      nilai: Math.round(list.reduce((s, x) => s + purchaseTotal(x), 0) / 1000),
      _meta: `${list.length} item`,
    }
  })

  const insight = useMemo(() => {
    const active = scoped.filter((p) => p.status !== "ditolak")
    if (!active.length) return null
    const top = [...active].sort((a, b) => purchaseTotal(b) - purchaseTotal(a))[0]
    const topShare = pct(purchaseTotal(top), stats.activeTotal)
    const high = active.filter((p) => p.priority === "tinggi")
    const highShare = pct(
      high.reduce((s, p) => s + purchaseTotal(p), 0),
      stats.activeTotal,
    )
    const parts = [
      `${top.item_name} menjadi pos terbesar dengan ${fmtCurrency(purchaseTotal(top))}, setara ${topShare} persen dari pengajuan aktif.`,
      `${high.length} dari ${active.length} item berprioritas tinggi dan menyerap ${highShare} persen anggaran.`,
    ]
    if (stats.pending)
      parts.push(
        `Masih ada ${stats.pending} pengajuan senilai ${fmtCurrency(stats.pendingValue)} yang menunggu keputusan ketua atau bendahara.`,
      )
    if (stats.actual) {
      parts.push(
        stats.saving >= 0
          ? `Dari barang yang sudah dibeli, realisasi ${fmtCurrency(stats.saving)} lebih hemat dibanding harga di RAB.`
          : `Dari barang yang sudah dibeli, realisasi melebihi RAB sebesar ${fmtCurrency(Math.abs(stats.saving))}.`,
      )
    }
    return parts.join(" ")
  }, [scoped, stats])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    const prioRank = { tinggi: 0, sedang: 1, rendah: 2 }
    return scoped
      .filter((p) => status === "semua" || p.status === status)
      .filter((p) => category === "semua" || p.category === category)
      .filter((p) => !term || [p.item_name, p.spec, p.reason, p.proposer_name, p.vendor].some((v) => v.toLowerCase().includes(term)))
      .sort((a, b) => {
        if (sort === "nilai") return purchaseTotal(b) - purchaseTotal(a)
        if (sort === "prioritas") return prioRank[a.priority] - prioRank[b.priority] || purchaseTotal(b) - purchaseTotal(a)
        return b.created_at.localeCompare(a.created_at)
      })
  }, [scoped, status, category, q, sort])

  const detail = purchases.rows.find((p) => p.id === detailId) ?? null

  const exportCsv = () => {
    if (!scoped.length) return toast.error("Belum ada data untuk diekspor")
    const title = source === "semua" ? "Rekap Pengadaan Divisi Operation AIO Tech" : `Kebutuhan dan Anggaran Divisi Operation, ${source}`
    const ordered = [...scoped].sort((a, b) => a.created_at.localeCompare(b.created_at))
    downloadFile(`RAB ${source === "semua" ? "Semua" : source} ${todayISO()}.csv`, toRabCSV(ordered, title), "text/csv")
    toast.success("File CSV diunduh", { description: "Bisa dibuka atau ditempel ke Google Sheets." })
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operasional"
        title="Pengadaan Barang"
        description="Catat setiap kebutuhan pembelian dari pengajuan sampai barang diterima. Ketua atau bendahara memberi keputusan, tim mencatat harga yang benar-benar dibayar, dan barang fisik langsung masuk ke inventaris."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={FileDown} onClick={exportCsv}>
              Ekspor RAB
            </Button>
            {canEdit ? (
              <>
                <Button variant="secondary" icon={FileUp} onClick={() => setImportOpen(true)}>
                  Impor CSV
                </Button>
                <Button icon={Plus} onClick={() => setForm({ open: true, purchase: null })}>
                  Pengajuan baru
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {sources.length > 0 ? (
        <div className="scroll-thin -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {["semua", ...sources].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSource(s)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                source === s
                  ? "border-brand-500 bg-brand-600 text-white shadow-sm"
                  : "border-line bg-surface text-ink-2 hover:bg-surface-2",
              )}
            >
              <Wallet className="h-3.5 w-3.5" />
              {s === "semua" ? "Semua anggaran" : s}
            </button>
          ))}
        </div>
      ) : null}

      <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {purchases.loading ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-40 rounded-3xl" />)
        ) : (
          <>
            <StatCard
              index={0}
              icon={ClipboardList}
              label="Total pengajuan"
              value={fmtCompactCurrency(stats.total)}
              deltaLabel={`${stats.count} item dari ${stats.proposers} pengusul`}
            />
            <StatCard
              index={1}
              icon={CircleDollarSign}
              label="Disetujui"
              value={fmtCompactCurrency(stats.approved)}
              delta={stats.approved ? 1 : 0}
              deltaLabel={`${pct(stats.approved, stats.total)} persen dari pengajuan, ${stats.approvedCount} item`}
            />
            <StatCard
              index={2}
              icon={ReceiptText}
              label="Realisasi belanja"
              value={fmtCompactCurrency(stats.actual)}
              tone="brown"
              delta={stats.actual ? (stats.saving >= 0 ? 1 : -1) : 0}
              deltaLabel={
                stats.actual
                  ? `${stats.saving >= 0 ? "Hemat" : "Lebih"} ${fmtCurrency(Math.abs(stats.saving))} dari RAB`
                  : "Belum ada pembelian"
              }
            />
            <StatCard
              index={3}
              icon={Hourglass}
              label="Menunggu keputusan"
              value={stats.pending}
              tone="brown"
              invert
              delta={stats.pending ? 1 : 0}
              deltaLabel={stats.pending ? `Senilai ${fmtCurrency(stats.pendingValue)}` : "Semua sudah diputuskan"}
            />
          </>
        )}
      </section>

      <Card className="mb-6 p-5 sm:p-6">
        <CardHeader icon={Scale} title="Alur anggaran" subtitle="Nilai pengajuan di setiap tahap. Klik tahap untuk menyaring daftar." />
        {stats.total > 0 ? (
          <>
            <div className="mt-5 flex h-4 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Komposisi nilai per tahap">
              {stats.byStatus
                .filter((s) => s.value > 0)
                .map((s) => (
                  <motion.div
                    key={s.status}
                    initial={{ width: 0 }}
                    animate={{ width: `${(s.value / stats.total) * 100}%` }}
                    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                    className={cn("h-full first:rounded-l-full last:rounded-r-full", DOT_CLASS[PURCHASE_STATUS_META[s.status].tone])}
                    title={`${PURCHASE_STATUS_META[s.status].label}: ${fmtCurrency(s.value)}`}
                  />
                ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {stats.byStatus.map((s) => {
                const m = PURCHASE_STATUS_META[s.status]
                const active = status === s.status
                return (
                  <button
                    key={s.status}
                    type="button"
                    onClick={() => setStatus(active ? "semua" : s.status)}
                    className={cn(
                      "rounded-2xl border px-3.5 py-3 text-left transition",
                      active
                        ? "border-brand-400 bg-brand-50 ring-4 ring-brand-400/10 dark:bg-brand-900/30"
                        : "border-line hover:bg-surface-2",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-ink-2">
                      <span className={cn("h-2 w-2 rounded-full", DOT_CLASS[m.tone])} />
                      {m.label}
                    </span>
                    <span className="mt-1 block text-sm font-extrabold text-ink tabular-nums">{fmtCompactCurrency(s.value)}</span>
                    <span className="text-[11px] text-ink-3">
                      {s.count} item, {pct(s.value, stats.total)} persen
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <p className="mt-4 text-sm text-ink-3">Belum ada pengajuan. Mulai dari tombol Pengajuan baru atau impor RAB dari CSV.</p>
        )}
      </Card>

      {byCategory.length ? (
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard
            icon={ChartPie}
            title="Anggaran per kategori"
            subtitle="Nilai pengajuan aktif dalam ribu rupiah, tanpa yang ditolak"
            insight={insight}
            table={{
              columns: ["Kategori", "Item", "Nilai"],
              rows: byCategory.map((c) => [c.name, c.count, fmtCurrency(c.value)]),
            }}
          >
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[200px_1fr]">
              <Donut
                data={donutData}
                height={200}
                centerValue={fmtCompactCurrency(stats.activeTotal).replace(/^Rp/, "")}
                centerLabel="rupiah aktif"
                unit="rb"
              />
              <DonutLegend data={donutData} unit="rb" />
            </div>
          </ChartCard>

          <ChartCard
            icon={ArrowDownWideNarrow}
            title="Nilai per prioritas"
            subtitle="Dalam ribu rupiah, pengajuan aktif"
            table={{ columns: ["Prioritas", "Nilai (ribu Rp)", "Item"], rows: priorityRows.map((r) => [r.label, r.nilai, r._meta]) }}
          >
            <Bars
              data={priorityRows}
              series={[{ key: "nilai", name: "Nilai" }]}
              horizontal
              height={190}
              unit="rb"
              valueLabels
              categoryWidth={80}
              cellColor={(row) => (row.label === "Tinggi" ? chart.critical : row.label === "Sedang" ? chart.warn : chart.neutral)}
            />
            {byCategory.some((c) => c.realisasi > 0) ? (
              <div className="mt-5 border-t border-line pt-4">
                <p className="mb-2 text-xs font-bold text-ink">Rencana dan realisasi per kategori</p>
                <p className="mb-3 text-[11px] text-ink-3">Hanya item yang sudah dibeli, dalam ribu rupiah.</p>
                <Bars
                  data={byCategory
                    .filter((c) => c.realisasi > 0)
                    .map((c) => ({ label: c.name, rencana: c.rencana, realisasi: c.realisasi }))}
                  series={[
                    { key: "rencana", name: "Rencana di RAB", color: chart.neutral },
                    { key: "realisasi", name: "Realisasi" },
                  ]}
                  horizontal
                  height={Math.max(150, byCategory.filter((c) => c.realisasi > 0).length * 64)}
                  unit="rb"
                  valueLabels
                  categoryWidth={150}
                />
              </div>
            ) : null}
          </ChartCard>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-2 border-b border-line p-4 lg:flex lg:items-center lg:gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Cari barang, pengusul, toko" className="col-span-2 lg:flex-1" />
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            className="lg:w-40"
            aria-label="Filter status"
          >
            <option value="semua">Semua status</option>
            {PURCHASE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PURCHASE_STATUS_META[s].label}
              </option>
            ))}
          </Select>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="lg:w-52"
            aria-label="Filter kategori"
          >
            <option value="semua">Semua kategori</option>
            {PURCHASE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="col-span-2 lg:w-44" aria-label="Urutkan">
            <option value="baru">Terbaru</option>
            <option value="nilai">Nilai terbesar</option>
            <option value="prioritas">Prioritas</option>
          </Select>
        </div>

        {purchases.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="Tidak ada pengajuan"
            description="Ubah filter, buat pengajuan baru, atau impor RAB dari CSV."
          />
        ) : (
          <>
            <div className="hidden lg:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-2/70 text-[11px] font-bold tracking-wide text-ink-3 uppercase">
                  <tr>
                    <th className="px-5 py-3">Barang atau kebutuhan</th>
                    <th className="px-3 py-3">Pengusul</th>
                    <th className="px-3 py-3 text-right">Jumlah</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="px-3 py-3">Prioritas</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {list.map((p) => {
                    const total = purchaseTotal(p)
                    return (
                      <tr key={p.id} onClick={() => setDetailId(p.id)} className="cursor-pointer transition hover:bg-surface-2/60">
                        <td className="max-w-[420px] px-5 py-3.5">
                          <p className="truncate font-bold text-ink">{p.item_name}</p>
                          <p className="truncate text-xs text-ink-3">
                            {p.category}
                            {p.spec ? `, ${p.spec}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="flex items-center gap-2 text-xs font-semibold text-ink-2">
                            <Avatar name={nameOf(p)} size="xs" />
                            <span className="max-w-[120px] truncate">{nameOf(p)}</span>
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right text-xs text-ink-2 tabular-nums">
                          {p.quantity} {p.unit}
                          <span className="block text-[11px] text-ink-3">@ {fmtCurrency(p.unit_price)}</span>
                        </td>
                        <td className="px-3 py-3.5 text-right font-bold text-ink tabular-nums">
                          {fmtCurrency(total)}
                          {p.actual_total !== null ? (
                            <span
                              className={cn(
                                "block text-[11px] font-semibold",
                                p.actual_total <= total ? "text-brand-600 dark:text-brand-300" : "text-rose-600",
                              )}
                            >
                              Realisasi {fmtCurrency(p.actual_total)}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-3.5">
                          <Badge tone={PURCHASE_PRIORITY_META[p.priority].tone}>{PURCHASE_PRIORITY_META[p.priority].label}</Badge>
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone={PURCHASE_STATUS_META[p.status].tone} dot>
                            {PURCHASE_STATUS_META[p.status].label}
                          </Badge>
                          {p.decided_at && p.status !== "diajukan" ? (
                            <span className="mt-1 block text-[11px] text-ink-3">{fmtDate(p.decided_at, "d MMM")}</span>
                          ) : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-surface-2/50 text-sm">
                  <tr>
                    <td className="px-5 py-3 font-bold text-ink" colSpan={3}>
                      {list.length} item ditampilkan
                    </td>
                    <td className="px-3 py-3 text-right font-extrabold text-ink tabular-nums">
                      {fmtCurrency(list.reduce((s, p) => s + purchaseTotal(p), 0))}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="divide-y divide-[var(--line)] lg:hidden">
              {list.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDetailId(p.id)}
                  className="flex w-full flex-col gap-2 p-4 text-left transition active:bg-surface-2"
                >
                  <div className="flex w-full items-start justify-between gap-3">
                    <p className="min-w-0 text-sm leading-snug font-bold text-ink">{p.item_name}</p>
                    <p className="shrink-0 text-sm font-extrabold text-ink tabular-nums">{fmtCompactCurrency(purchaseTotal(p))}</p>
                  </div>
                  <p className="text-xs text-ink-3">
                    {p.quantity} {p.unit} x {fmtCurrency(p.unit_price)}, {nameOf(p)}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={PURCHASE_STATUS_META[p.status].tone} dot>
                      {PURCHASE_STATUS_META[p.status].label}
                    </Badge>
                    <Badge tone={PURCHASE_PRIORITY_META[p.priority].tone}>{PURCHASE_PRIORITY_META[p.priority].label}</Badge>
                    <Badge tone="slate">{p.category}</Badge>
                  </div>
                </button>
              ))}
              <div className="flex items-center justify-between bg-surface-2/50 px-4 py-3 text-sm">
                <span className="font-bold text-ink">{list.length} item</span>
                <span className="font-extrabold text-ink tabular-nums">{fmtCurrency(list.reduce((s, p) => s + purchaseTotal(p), 0))}</span>
              </div>
            </div>
          </>
        )}
      </Card>

      {form.open ? (
        <PurchaseForm
          purchase={form.purchase}
          defaultSource={source !== "semua" ? source : undefined}
          onClose={() => setForm({ open: false, purchase: null })}
        />
      ) : null}
      {detail && !form.open ? (
        <PurchaseDetail
          purchase={detail}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setForm({ open: true, purchase: detail })
          }}
        />
      ) : null}
      {importOpen ? <ImportRabModal onClose={() => setImportOpen(false)} /> : null}
    </div>
  )
}
