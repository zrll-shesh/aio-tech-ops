"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { FileText, MessageCircle, Trash } from "lucide-react"
import type { Task, TaskPriority, TaskStatus } from "@/lib/types"
import { deleteRow, insertRow, updateRow, useTable } from "@/lib/store"
import { useAuth } from "@/lib/auth"
import { PRIORITIES, PRIORITY_META, TASK_STATUSES, TASK_STATUS_META } from "@/lib/constants"
import { shiftDate } from "@/lib/utils"
import { Modal, useConfirm } from "@/components/ui/overlay"
import { Button, Field, Input, LinkButton, Select, Textarea } from "@/components/ui/primitives"
import { taskReminder, waLink, waNumber } from "@/lib/wa"

export function TaskForm({
  open,
  onClose,
  task,
  defaultStatus = "todo",
}: {
  open: boolean
  onClose: () => void
  task?: Task | null
  defaultStatus?: TaskStatus
}) {
  const { user, canEdit } = useAuth()
  const confirm = useConfirm()
  const { rows: profiles } = useTable("profiles")
  const { rows: meetings } = useTable("meetings")
  const members = profiles
  const editing = !!task

  const [title, setTitle] = useState(task?.title ?? "")
  const [description, setDescription] = useState(task?.description ?? "")
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaultStatus)
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "sedang")
  const [assignee, setAssignee] = useState(task?.assignee_id ?? user?.id ?? "")
  const [due, setDue] = useState(task?.due_date ?? shiftDate(7))
  const [meetingId, setMeetingId] = useState(task?.meeting_id ?? "")
  const [saving, setSaving] = useState(false)
  const assigneeProfile = profiles.find((p) => p.id === (task?.assignee_id ?? null))
  const remindHref =
    task && assigneeProfile && task.status !== "done"
      ? waLink(assigneeProfile.phone, taskReminder(task, assigneeProfile.full_name, user?.full_name ?? "Tim Operasional"))
      : null

  const save = async () => {
    if (!title.trim()) {
      toast.error("Judul tugas wajib diisi")
      return
    }
    setSaving(true)
    const payload = {
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      assignee_id: assignee || null,
      due_date: due || null,
      meeting_id: meetingId || null,
      completed_at: status === "done" ? (task?.completed_at ?? new Date().toISOString()) : null,
    }
    try {
      if (editing && task) {
        await updateRow("tasks", task.id, payload, { label: payload.title })
        toast.success("Tugas diperbarui")
      } else {
        await insertRow("tasks", { ...payload, created_by: user?.id ?? null }, { label: payload.title })
        toast.success("Tugas ditambahkan")
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan tugas")
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!task) return
    const ok = await confirm({
      title: "Hapus tugas?",
      description: `"${task.title}" akan dihapus permanen.`,
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("tasks", task.id, { label: task.title })
      toast.success("Tugas dihapus")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  const meeting = meetings.find((m) => m.id === meetingId)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? (canEdit ? "Edit Tugas" : "Detail Tugas") : "Tugas Baru"}
      footer={
        canEdit ? (
          <>
            {editing ? (
              <Button variant="ghost" icon={Trash} onClick={() => void remove()} className="mr-auto text-rose-600">
                Hapus
              </Button>
            ) : null}
            {remindHref ? (
              <LinkButton
                href={remindHref}
                external
                variant="soft"
                icon={MessageCircle}
                title={
                  waNumber(assigneeProfile?.phone)
                    ? `Kirim pengingat ke ${assigneeProfile?.full_name}`
                    : "Nomor belum diisi, pilih kontak di WhatsApp"
                }
              >
                Ingatkan
              </LinkButton>
            ) : null}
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
      <fieldset disabled={!canEdit} className="space-y-4">
        <Field label="Judul tugas" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Apa yang perlu dikerjakan" />
        </Field>
        <Field label="Deskripsi">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Detail, konteks, atau kriteria selesai"
          />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Prioritas">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Penanggung jawab">
            <Select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">Belum ditentukan</option>
              {members.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tenggat">
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="Terkait notulensi" className="sm:col-span-2">
            <Select value={meetingId} onChange={(e) => setMeetingId(e.target.value)}>
              <option value="">Tidak terkait rapat</option>
              {[...meetings]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        {meeting ? (
          <Link
            href={`/notulensi/${meeting.id}`}
            className="inline-flex items-center gap-2 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
          >
            <FileText className="h-3.5 w-3.5" /> Buka notulensi {meeting.title}
          </Link>
        ) : null}
      </fieldset>
    </Modal>
  )
}
