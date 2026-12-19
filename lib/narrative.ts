import { subDays } from "date-fns"
import type { FieldReport, InventoryItem, InventoryLoan, Profile, Task, TrapUnit } from "./types"
import { availableQty, isLowStock, isOverdueLoan, isOverdueTask, serviceDue } from "./insights"
import { parseDate } from "./utils"
import type { Tone } from "./constants"

export interface Insight {
  tone: Tone
  title: string
  text: string
  href: string
}

interface Input {
  tasks: Task[]
  items: InventoryItem[]
  loans: InventoryLoan[]
  units: TrapUnit[]
  reports: FieldReport[]
  profiles: Profile[]
}

function inRange(value: string | null | undefined, from: Date, to: Date) {
  const d = parseDate(value)
  return !!d && d >= from && d < to
}

export function buildInsights({ tasks, items, loans, units, reports, profiles }: Input): Insight[] {
  const out: Insight[] = []
  const now = new Date()
  const w1 = subDays(now, 7)
  const w2 = subDays(now, 14)
  const nameOf = (id: string | null) => profiles.find((p) => p.id === id)?.full_name.split(" ")[0] ?? "anggota tim"

  const doneThis = tasks.filter((t) => t.status === "done" && inRange(t.completed_at, w1, now)).length
  const doneLast = tasks.filter((t) => t.status === "done" && inRange(t.completed_at, w2, w1)).length
  const diff = doneLast ? Math.round(((doneThis - doneLast) / doneLast) * 100) : 0
  out.push({
    tone: doneThis >= doneLast ? "green" : "amber",
    title: "Produktivitas tim",
    text:
      doneLast === 0
        ? `Tim menyelesaikan ${doneThis} tugas dalam 7 hari terakhir.`
        : `Tim menyelesaikan ${doneThis} tugas dalam 7 hari terakhir, ${diff >= 0 ? "naik" : "turun"} ${Math.abs(diff)} persen dibanding minggu sebelumnya.`,
    href: "/analitik",
  })

  const overdue = tasks.filter(isOverdueTask)
  if (overdue.length) {
    const counts = new Map<string, number>()
    overdue.forEach((t) => counts.set(t.assignee_id ?? "", (counts.get(t.assignee_id ?? "") ?? 0) + 1))
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
    out.push({
      tone: "red",
      title: "Tenggat terlewat",
      text: `${overdue.length} tugas sudah melewati tenggat. Paling banyak dipegang ${nameOf(top[0] || null)} dengan ${top[1]} tugas, pertimbangkan untuk membagi ulang beban kerja.`,
      href: "/tugas",
    })
  }

  const low = items.filter((i) => isLowStock(i, loans))
  if (low.length) {
    const worst = low.sort((a, b) => availableQty(a, loans) - a.min_stock - (availableQty(b, loans) - b.min_stock))[0]
    out.push({
      tone: "amber",
      title: "Stok menipis",
      text: `${worst.name} tersisa ${availableQty(worst, loans)} ${worst.unit} siap pakai dari batas minimum ${worst.min_stock}. ${low.length > 1 ? `Ada ${low.length - 1} barang lain yang juga perlu ditambah.` : "Tambah stok sebelum jadwal instalasi berikutnya."}`,
      href: "/inventaris",
    })
  }

  const offline = units.filter((u) => u.status === "offline")
  const due = units.filter((u) => serviceDue(u, 3))
  if (offline.length || due.length) {
    out.push({
      tone: offline.length ? "red" : "amber",
      title: "Kondisi unit lapangan",
      text: `${offline.length ? `${offline.map((u) => u.code).join(", ")} sedang offline. ` : ""}${due.length ? `${due.length} unit masuk jadwal perawatan dalam 3 hari ke depan.` : ""}`.trim(),
      href: "/perangkat",
    })
  }

  const recent = reports.filter((r) => inRange(r.visit_date, w2, now))
  const prev = reports.filter((r) => inRange(r.visit_date, subDays(now, 28), w2))
  if (recent.length) {
    const avg = Math.round(recent.reduce((s, r) => s + r.pest_count, 0) / recent.length)
    const avgPrev = prev.length ? Math.round(prev.reduce((s, r) => s + r.pest_count, 0) / prev.length) : 0
    const byUnit = new Map<string, number[]>()
    recent.forEach((r) => {
      const arr = byUnit.get(r.unit_id ?? "") ?? []
      arr.push(r.pest_count)
      byUnit.set(r.unit_id ?? "", arr)
    })
    const ranked = [...byUnit.entries()]
      .map(([id, arr]) => ({ id, avg: arr.reduce((s, v) => s + v, 0) / arr.length }))
      .sort((a, b) => b.avg - a.avg)
    const hot = units.find((u) => u.id === ranked[0]?.id)
    const change = avgPrev ? Math.round(((avg - avgPrev) / avgPrev) * 100) : 0
    out.push({
      tone: change > 15 ? "amber" : "green",
      title: "Tangkapan hama",
      text: `Rata-rata ${avg} serangga per kunjungan dalam 14 hari terakhir${avgPrev ? `, ${change >= 0 ? "naik" : "turun"} ${Math.abs(change)} persen dari periode sebelumnya` : ""}. ${hot ? `Tertinggi di ${hot.code} ${hot.location_name}, prioritaskan pemantauan di lokasi ini.` : ""}`.trim(),
      href: "/lapangan",
    })
  }

  const late = loans.filter(isOverdueLoan)
  if (late.length) {
    out.push({
      tone: "amber",
      title: "Peminjaman terlambat",
      text: `${late.length} barang belum dikembalikan melewati tanggal yang disepakati. Ingatkan ${late
        .map((l) => nameOf(l.borrower_id))
        .filter((v, i, a) => a.indexOf(v) === i)
        .join(" dan ")}.`,
      href: "/inventaris?tab=peminjaman",
    })
  }

  return out
}
