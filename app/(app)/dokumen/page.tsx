"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import {
  Download,
  ExternalLink,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Link2,
  Paperclip,
  Pencil,
  Plus,
  Trash,
  type LucideIcon,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { deleteRow, insertRow, updateRow, useTable } from "@/lib/store"
import { DOC_CATEGORIES, DOC_TONE, TONE_CLASS } from "@/lib/constants"
import type { DocCategory, DocumentItem } from "@/lib/types"
import { cn, fmtDate } from "@/lib/utils"
import { deleteFile, fmtBytes, MAX_FILE_MB, uploadFile, useFileUrl } from "@/lib/files"
import { useQuickAdd } from "@/lib/quickAdd"
import { Modal, useConfirm } from "@/components/ui/overlay"
import { FileDrop } from "@/components/ui/files"
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LinkButton,
  PageHeader,
  SearchInput,
  Segmented,
  Select,
  Skeleton,
  StatPill,
  Textarea,
} from "@/components/ui/primitives"

const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg,.webp,image/*,application/pdf"

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return "Tautan"
  }
}

function iconFor(doc: Pick<DocumentItem, "file_type" | "file_name">): LucideIcon {
  const t = `${doc.file_type ?? ""} ${doc.file_name ?? ""}`.toLowerCase()
  if (/image|\.png|\.jpe?g|\.webp/.test(t)) return FileImage
  if (/sheet|excel|\.xlsx?|\.csv/.test(t)) return FileSpreadsheet
  return FileText
}

function extOf(name: string | null) {
  const m = (name ?? "").match(/\.([a-z0-9]+)$/i)
  return m ? m[1].toUpperCase() : "FILE"
}

function OpenButton({ doc }: { doc: DocumentItem }) {
  const { url, loading } = useFileUrl(doc.file_ref)
  if (!doc.file_ref) {
    return (
      <LinkButton href={doc.url} external size="sm" variant="soft" icon={ExternalLink}>
        Buka
      </LinkButton>
    )
  }
  if (loading || !url) {
    return (
      <Button size="sm" variant="soft" icon={Download} disabled loading={loading}>
        {loading ? "Memuat" : "Tidak ditemukan"}
      </Button>
    )
  }
  return (
    <LinkButton href={url} external size="sm" variant="soft" icon={ExternalLink}>
      Buka
    </LinkButton>
  )
}

export default function DokumenPage() {
  const { canEdit, user } = useAuth()
  const confirm = useConfirm()
  const docs = useTable("documents")
  const profiles = useTable("profiles")
  const [q, setQ] = useState("")
  const [cat, setCat] = useState<"semua" | DocCategory>("semua")
  const [form, setForm] = useState<{ open: boolean, doc: DocumentItem | null }>({ open: false, doc: null })

  useQuickAdd("dokumen", () => canEdit && setForm({ open: true, doc: null }))

  const nameOf = (id: string | null) => profiles.rows.find((p) => p.id === id)?.full_name ?? "Anggota tim"

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return docs.rows
      .filter((d) => cat === "semua" || d.category === cat)
      .filter(
        (d) =>
          !term ||
          d.title.toLowerCase().includes(term) ||
          d.description.toLowerCase().includes(term) ||
          (d.file_name ?? "").toLowerCase().includes(term),
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [docs.rows, q, cat])

  const summary = useMemo(
    () => ({
      files: docs.rows.filter((d) => d.file_ref).length,
      links: docs.rows.filter((d) => !d.file_ref).length,
      size: docs.rows.reduce((s, d) => s + (d.file_size ?? 0), 0),
    }),
    [docs.rows],
  )

  const remove = async (d: DocumentItem) => {
    const ok = await confirm({
      title: "Hapus dokumen?",
      description: d.file_ref
        ? `"${d.title}" beserta file yang diunggah akan dihapus permanen.`
        : `Tautan "${d.title}" akan dihapus dari daftar. File aslinya tidak ikut terhapus.`,
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("documents", d.id, { label: d.title })
      await deleteFile(d.file_ref)
      toast.success("Dokumen dihapus")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Tim"
        title="Dokumen dan SOP"
        description="Simpan SOP, proposal, laporan, kontrak, dan desain di satu tempat. Unggah file langsung atau tempel tautan Google Drive, Figma, dan lainnya."
        actions={
          canEdit ? (
            <Button icon={Plus} onClick={() => setForm({ open: true, doc: null })}>
              Tambah dokumen
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <StatPill label="Total dokumen" value={docs.rows.length} />
        <StatPill label="File diunggah" value={summary.files} tone="blue" />
        <StatPill label="Tautan" value={summary.links} tone="brown" />
        <StatPill label="Ukuran file" value={fmtBytes(summary.size)} tone="green" />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {DOC_CATEGORIES.map((c) => {
          const n = docs.rows.filter((d) => d.category === c).length
          const active = cat === c
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCat(active ? "semua" : c)}
              className={cn("card card-hover p-4 text-left", active && "ring-2 ring-brand-400")}
            >
              <span className={cn("inline-flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset", TONE_CLASS[DOC_TONE[c]])}>
                <FolderOpen className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-bold text-ink">{c}</p>
              <p className="text-xs text-ink-3">{n} dokumen</p>
            </button>
          )
        })}
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-2 border-b border-line p-4 sm:flex sm:items-center sm:gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Cari judul, isi, atau nama file" className="col-span-2 flex-1" />
          <Select value={cat} onChange={(e) => setCat(e.target.value as typeof cat)} className="col-span-2 sm:w-44">
            <option value="semua">Semua kategori</option>
            {DOC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
        {docs.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Belum ada dokumen"
            description="Unggah file atau tambahkan tautan SOP dan dokumen penting lain."
          />
        ) : (
          <div className="divide-line divide-y">
            {filtered.map((d) => {
              const Icon = iconFor(d)
              return (
                <div key={d.id} className="flex flex-col gap-3 p-4 transition hover:bg-surface-2/60 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={cn(
                        "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset",
                        TONE_CLASS[DOC_TONE[d.category]],
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      {d.file_ref ? (
                        <span className="absolute -right-1.5 -bottom-1.5 rounded-md bg-surface px-1 text-[8.5px] font-extrabold text-ink-2 ring-1 ring-[var(--line)]">
                          {extOf(d.file_name)}
                        </span>
                      ) : null}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-ink">{d.title}</p>
                        <Badge tone={DOC_TONE[d.category]}>{d.category}</Badge>
                      </div>
                      {d.description ? <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{d.description}</p> : null}
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-ink-3">
                        <Avatar name={nameOf(d.owner_id)} size="xs" /> {nameOf(d.owner_id)}
                        <span className="text-ink-3/50">|</span>
                        {fmtDate(d.created_at)}
                        <span className="text-ink-3/50">|</span>
                        {d.file_ref ? (
                          <span className="inline-flex items-center gap-1">
                            <Paperclip className="h-3 w-3" />
                            <span className="max-w-[12rem] truncate">{d.file_name}</span>, {fmtBytes(d.file_size)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Link2 className="h-3 w-3" /> {hostOf(d.url)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <OpenButton doc={d} />
                    {canEdit ? (
                      <>
                        <Button size="icon" variant="ghost" aria-label="Edit dokumen" onClick={() => setForm({ open: true, doc: d })}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Hapus dokumen"
                          onClick={() => void remove(d)}
                          className="text-rose-600"
                        >
                          <Trash className="h-4 w-4" />
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {form.open ? <DocForm doc={form.doc} ownerId={user?.id ?? null} onClose={() => setForm({ open: false, doc: null })} /> : null}
    </div>
  )
}

function DocForm({ doc, ownerId, onClose }: { doc: DocumentItem | null, ownerId: string | null, onClose: () => void }) {
  const [mode, setMode] = useState<"file" | "link">(doc ? (doc.file_ref ? "file" : "link") : "file")
  const [title, setTitle] = useState(doc?.title ?? "")
  const [category, setCategory] = useState<DocCategory>(doc?.category ?? "SOP")
  const [url, setUrl] = useState(doc?.url ?? "")
  const [description, setDescription] = useState(doc?.description ?? "")
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const pick = (files: File[]) => {
    const f = files[0]
    if (!f) return
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      toast.error(`Ukuran file maksimal ${MAX_FILE_MB} MB`)
      return
    }
    setFile(f)
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "))
  }

  const save = async () => {
    if (!title.trim()) return toast.error("Judul dokumen wajib diisi")
    setSaving(true)
    try {
      let fileFields: Pick<DocumentItem, "file_ref" | "file_name" | "file_size" | "file_type" | "url">
      if (mode === "file") {
        if (file) {
          const ref = await uploadFile(file, "dokumen", file.name)
          fileFields = { file_ref: ref, file_name: file.name, file_size: file.size, file_type: file.type || null, url: "" }
          if (doc?.file_ref) await deleteFile(doc.file_ref)
        } else if (doc?.file_ref) {
          fileFields = { file_ref: doc.file_ref, file_name: doc.file_name, file_size: doc.file_size, file_type: doc.file_type, url: "" }
        } else {
          setSaving(false)
          return toast.error("Pilih file yang ingin diunggah")
        }
      } else {
        const link = url.trim()
        if (!/^https?:\/\//i.test(link)) {
          setSaving(false)
          return toast.error("Tautan harus diawali https://")
        }
        fileFields = { file_ref: null, file_name: null, file_size: null, file_type: null, url: link }
        if (doc?.file_ref) await deleteFile(doc.file_ref)
      }
      const payload = { title: title.trim(), category, description: description.trim(), ...fileFields }
      if (doc) {
        await updateRow("documents", doc.id, payload, { label: payload.title })
        toast.success("Dokumen diperbarui")
      } else {
        await insertRow(
          "documents",
          { ...payload, owner_id: ownerId },
          { label: payload.title, message: mode === "file" ? `mengunggah dokumen "${payload.title}"` : undefined },
        )
        toast.success(mode === "file" ? "File berhasil diunggah" : "Dokumen ditambahkan")
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan dokumen")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={doc ? "Edit Dokumen" : "Tambah Dokumen"}
      description="Unggah file sampai 10 MB, atau tempel tautan dari Google Drive, Docs, Figma, dan Notion."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={() => void save()} loading={saving}>
            {saving && mode === "file" && file ? "Mengunggah" : "Simpan"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "file", label: "Unggah file" },
            { value: "link", label: "Tempel tautan" },
          ]}
        />
        {mode === "file" ? (
          <div>
            <FileDrop onFiles={pick} accept={ACCEPT} hint={`PDF, Word, Excel, PowerPoint, atau gambar. Maksimal ${MAX_FILE_MB} MB.`} />
            {file || doc?.file_ref ? (
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5 ring-1 ring-[var(--line)]">
                <Paperclip className="h-4 w-4 shrink-0 text-ink-3" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{file?.name ?? doc?.file_name}</p>
                  <p className="text-[11px] text-ink-3">
                    {file ? `${fmtBytes(file.size)}, siap diunggah` : `${fmtBytes(doc?.file_size)}, sudah tersimpan`}
                  </p>
                </div>
                {file ? (
                  <Button size="sm" variant="ghost" onClick={() => setFile(null)}>
                    Ganti
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <Field label="Tautan" required>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/..." inputMode="url" />
          </Field>
        )}
        <Field label="Judul" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: SOP Instalasi Unit" />
        </Field>
        <Field label="Kategori">
          <Select value={category} onChange={(e) => setCategory(e.target.value as DocCategory)}>
            {DOC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Deskripsi singkat">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        </Field>
      </div>
    </Modal>
  )
}
