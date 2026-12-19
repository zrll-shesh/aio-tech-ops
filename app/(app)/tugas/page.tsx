"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { CalendarClock, FileText, GripVertical, Plus, SquareKanban } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { updateRow, useTable } from "@/lib/store"
import { isOverdueTask } from "@/lib/insights"
import { DOT_CLASS, PRIORITIES, PRIORITY_META, TASK_STATUSES, TASK_STATUS_META } from "@/lib/constants"
import type { Task, TaskPriority, TaskStatus } from "@/lib/types"
import { cn, daysUntil, dueLabel, pct } from "@/lib/utils"
import { TaskForm } from "@/components/features/TaskForm"
import {
  Avatar,
  Badge,
  Button,
  Card,
  PageHeader,
  Progress,
  SearchInput,
  Select,
  Skeleton,
  StatPill,
  Switch,
} from "@/components/ui/primitives"
import { useQuickAdd } from "@/lib/quickAdd"

export default function TugasPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[600px] rounded-3xl" />}>
      <TugasBoard />
    </Suspense>
  )
}

function TugasBoard() {
  const { user, canEdit } = useAuth()
  const tasks = useTable("tasks")
  const profiles = useTable("profiles")
  const meetings = useTable("meetings")
  const params = useSearchParams()
  const router = useRouter()
  const [q, setQ] = useState("")
  const [assignee, setAssignee] = useState("semua")
  const [priority, setPriority] = useState<"semua" | TaskPriority>("semua")
  const [mine, setMine] = useState(false)
  const [showDone, setShowDone] = useState(true)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overCol, setOverCol] = useState<TaskStatus | null>(null)
  const [form, setForm] = useState<{ open: boolean, task: Task | null, status?: TaskStatus }>({ open: false, task: null })
  useQuickAdd("tugas", () => canEdit && setForm({ open: true, task: null }))

  const openId = params.get("open")
  useEffect(() => {
    if (!openId || tasks.loading) return
    const t = tasks.rows.find((x) => x.id === openId)
    if (t) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({ open: true, task: t })
    }
  }, [openId, tasks.loading, tasks.rows])

  const nameOf = (id: string | null) => profiles.rows.find((p) => p.id === id)?.full_name ?? "Belum ditentukan"
  const meetingOf = (id: string | null) => meetings.rows.find((m) => m.id === id)

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return tasks.rows.filter((t) => {
      if (term && !t.title.toLowerCase().includes(term) && !t.description.toLowerCase().includes(term)) return false
      if (assignee !== "semua" && t.assignee_id !== assignee) return false
      if (priority !== "semua" && t.priority !== priority) return false
      if (mine && t.assignee_id !== user?.id) return false
      return true
    })
  }, [tasks.rows, q, assignee, priority, mine, user?.id])

  const columns = useMemo(() => {
    const sortFn = (a: Task, b: Task) =>
      PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")
    return TASK_STATUSES.map((s) => {
      let list = filtered.filter((t) => t.status === s)
      if (s === "done") {
        list = list.sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? "")).slice(0, 8)
      } else {
        list = list.sort(sortFn)
      }
      return { status: s, list, total: filtered.filter((t) => t.status === s).length }
    })
  }, [filtered])

  const summary = useMemo(() => {
    const open = tasks.rows.filter((t) => t.status !== "done")
    const done = tasks.rows.filter((t) => t.status === "done")
    return {
      open: open.length,
      overdue: tasks.rows.filter(isOverdueTask).length,
      dueWeek: open.filter((t) => {
        const n = daysUntil(t.due_date)
        return n !== null && n >= 0 && n <= 7
      }).length,
      rate: pct(done.length, tasks.rows.length),
    }
  }, [tasks.rows])

  const move = async (id: string, status: TaskStatus) => {
    const t = tasks.rows.find((x) => x.id === id)
    if (!t || t.status === status) return
    try {
      await updateRow(
        "tasks",
        id,
        { status, completed_at: status === "done" ? new Date().toISOString() : null },
        { label: t.title, message: `memindahkan tugas "${t.title}" ke ${TASK_STATUS_META[status].label}` },
      )
      if (status === "done") toast.success("Mantap, tugas selesai")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memindahkan tugas")
    }
  }

  const closeForm = () => {
    setForm({ open: false, task: null })
    if (openId) router.replace("/tugas")
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operasional"
        title="Papan Tugas"
        description="Geser kartu antar kolom untuk memperbarui status. Tugas dari notulensi otomatis muncul di sini lengkap dengan penanggung jawab dan tenggat."
        actions={
          canEdit ? (
            <Button icon={Plus} onClick={() => setForm({ open: true, task: null })}>
              Tugas baru
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <StatPill label="Terbuka" value={summary.open} tone="blue" />
        <StatPill label="Jatuh tempo 7 hari" value={summary.dueWeek} tone="amber" />
        <StatPill label="Terlambat" value={summary.overdue} tone="red" />
        <StatPill label="Tingkat selesai" value={`${summary.rate}%`} tone="green" />
      </div>

      <Card className="mb-6 grid grid-cols-2 gap-2 p-3 md:grid-cols-4 xl:flex xl:items-center xl:gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="Cari tugas" className="col-span-2 flex-1 md:col-span-4 xl:col-span-1" />
        <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="xl:w-48">
          <option value="semua">Semua anggota</option>
          {profiles.rows.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </Select>
        <Select value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)} className="xl:w-40">
          <option value="semua">Semua prioritas</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_META[p].label}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2 px-2 text-xs font-semibold text-ink-2">
          <Switch checked={mine} onChange={setMine} label="Tugas saya" /> Tugas saya
        </label>
        <label className="flex items-center gap-2 px-2 text-xs font-semibold text-ink-2">
          <Switch checked={showDone} onChange={setShowDone} label="Tampilkan selesai" /> Kolom selesai
        </label>
      </Card>

      <p className="mb-3 text-xs text-ink-3 md:hidden">Geser ke samping untuk melihat kolom lain. Ketuk kartu untuk mengubah status.</p>

      {tasks.loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[480px] rounded-3xl" />
          ))}
        </div>
      ) : (
        <div
          className={cn(
            "scroll-thin -mx-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:snap-none md:items-stretch md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 md:pb-0",
            showDone ? "xl:grid-cols-4" : "xl:grid-cols-3",
          )}
        >
          {columns
            .filter((c) => showDone || c.status !== "done")
            .map((col) => {
              const meta = TASK_STATUS_META[col.status]
              return (
                <div
                  key={col.status}
                  onDragOver={(e) => {
                    if (!canEdit) return
                    e.preventDefault()
                    setOverCol(col.status)
                  }}
                  onDragLeave={() => setOverCol((c) => (c === col.status ? null : c))}
                  onDrop={(e) => {
                    e.preventDefault()
                    const id = e.dataTransfer.getData("text/plain") || dragId
                    setOverCol(null)
                    setDragId(null)
                    if (id) void move(id, col.status)
                  }}
                  className={cn(
                    "flex min-h-[420px] w-[84vw] max-w-[340px] shrink-0 snap-start flex-col rounded-3xl border border-line bg-surface-2/70 p-3 transition md:w-auto md:max-w-none md:min-w-0",
                    overCol === col.status && "border-brand-400 bg-brand-50/60 ring-4 ring-brand-400/10 dark:bg-brand-950/40",
                  )}
                >
                  <div className="mb-3 flex items-center justify-between px-1.5 pt-1">
                    <div className="flex items-center gap-2">
                      <span className={cn("h-2.5 w-2.5 rounded-full", DOT_CLASS[meta.tone])} />
                      <p className="text-sm font-bold text-ink">{meta.label}</p>
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-ink-2 ring-1 ring-[var(--line)]">
                        {col.total}
                      </span>
                    </div>
                    {canEdit && col.status !== "done" ? (
                      <button
                        type="button"
                        aria-label={`Tambah tugas ke ${meta.label}`}
                        onClick={() => setForm({ open: true, task: null, status: col.status })}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition hover:bg-surface hover:text-ink"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                  <p className="mb-3 px-1.5 text-[11px] text-ink-3">{meta.hint}</p>
                  <div className="flex-1 space-y-2.5">
                    <AnimatePresence initial={false}>
                      {col.list.map((t) => {
                        const overdue = isOverdueTask(t)
                        const n = daysUntil(t.due_date)
                        const m = meetingOf(t.meeting_id)
                        return (
                          <motion.div
                            key={t.id}
                            layout
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ type: "spring", stiffness: 500, damping: 38 }}
                          >
                            <div
                              draggable={canEdit}
                              onDragStart={(e) => {
                                e.dataTransfer.setData("text/plain", t.id)
                                e.dataTransfer.effectAllowed = "move"
                                setDragId(t.id)
                              }}
                              onDragEnd={() => {
                                setDragId(null)
                                setOverCol(null)
                              }}
                              onClick={() => setForm({ open: true, task: t })}
                              className={cn(
                                "group card cursor-pointer rounded-2xl p-3.5 transition hover:border-brand-300/70",
                                dragId === t.id && "rotate-1 opacity-60",
                                t.status === "done" && "opacity-75",
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <Badge tone={PRIORITY_META[t.priority].tone}>{PRIORITY_META[t.priority].label}</Badge>
                                {canEdit ? (
                                  <GripVertical className="h-4 w-4 text-ink-3 opacity-0 transition group-hover:opacity-100" />
                                ) : null}
                              </div>
                              <p
                                className={cn(
                                  "mt-2 text-sm leading-snug font-bold text-ink",
                                  t.status === "done" && "line-through decoration-ink-3/50",
                                )}
                              >
                                {t.title}
                              </p>
                              {t.description ? (
                                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-3">{t.description}</p>
                              ) : null}
                              {m ? (
                                <p className="mt-2 inline-flex max-w-full items-center gap-1 truncate rounded-md bg-surface-2 px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-2">
                                  <FileText className="h-3 w-3 shrink-0" />
                                  <span className="truncate">{m.title}</span>
                                </p>
                              ) : null}
                              <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 text-[11px] font-semibold",
                                    t.status === "done"
                                      ? "text-ink-3"
                                      : overdue
                                        ? "text-rose-600 dark:text-rose-300"
                                        : n !== null && n <= 1
                                          ? "text-amber-700 dark:text-amber-300"
                                          : "text-ink-3",
                                  )}
                                >
                                  <CalendarClock className="h-3.5 w-3.5" />
                                  {t.status === "done" ? "Selesai" : dueLabel(t.due_date)}
                                </span>
                                <Avatar name={nameOf(t.assignee_id)} size="xs" />
                              </div>
                            </div>
                          </motion.div>
                        )
                      })}
                    </AnimatePresence>
                    {col.list.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line py-10 text-center">
                        <SquareKanban className="h-5 w-5 text-ink-3" />
                        <p className="mt-2 text-xs text-ink-3">{canEdit ? "Seret kartu ke sini" : "Kosong"}</p>
                      </div>
                    ) : null}
                    {col.status === "done" && col.total > col.list.length ? (
                      <p className="px-2 text-center text-[11px] text-ink-3">Menampilkan 8 terbaru dari {col.total} tugas selesai</p>
                    ) : null}
                  </div>
                  {col.status !== "done" && col.total > 0 ? (
                    <div className="mt-3 px-1.5">
                      <Progress
                        value={pct(col.list.filter((t) => !isOverdueTask(t)).length, col.list.length)}
                        tone={col.list.some(isOverdueTask) ? "amber" : "green"}
                      />
                      <p className="mt-1.5 text-[10.5px] text-ink-3">
                        {col.list.filter(isOverdueTask).length} terlambat dari {col.list.length} tugas
                      </p>
                    </div>
                  ) : null}
                </div>
              )
            })}
        </div>
      )}

      {form.open ? <TaskForm open={form.open} onClose={closeForm} task={form.task} defaultStatus={form.status} /> : null}
    </div>
  )
}
