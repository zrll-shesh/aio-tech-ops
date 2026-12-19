"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { Mail, Pencil, Phone, Plus, ShieldCheck, Trash, UserPlus, Users } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { deleteRow, insertRow, updateRow, useTable } from "@/lib/store"
import { isOverdueTask } from "@/lib/insights"
import { DIVISIONS, ROLE_META } from "@/lib/constants"
import type { Profile, Role } from "@/lib/types"
import { daysUntil, pct } from "@/lib/utils"
import { matchMember, normName, titleCase } from "@/lib/names"
import { Bars, ChartCard } from "@/components/charts/Charts"
import { Modal, useConfirm } from "@/components/ui/overlay"
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Progress,
  Select,
  Skeleton,
  StatPill,
} from "@/components/ui/primitives"

const ROLES: Role[] = ["admin", "operasional", "viewer"]

export default function TimPage() {
  const { user, isAdmin } = useAuth()
  const confirm = useConfirm()
  const profiles = useTable("profiles")
  const tasks = useTable("tasks")
  const [form, setForm] = useState<{ open: boolean, profile: Profile | null }>({ open: false, profile: null })

  const stats = useMemo(
    () =>
      profiles.rows.map((p) => {
        const mine = tasks.rows.filter((t) => t.assignee_id === p.id)
        const open = mine.filter((t) => t.status !== "done")
        const overdue = mine.filter(isOverdueTask)
        const done30 = mine.filter((t) => {
          if (t.status !== "done") return false
          const n = daysUntil(t.completed_at)
          return n !== null && n >= -30
        })
        const onTime = done30.filter((t) => !t.due_date || !t.completed_at || t.completed_at.slice(0, 10) <= t.due_date).length
        return { p, open: open.length, overdue: overdue.length, done30: done30.length, onTime: pct(onTime, done30.length) }
      }),
    [profiles.rows, tasks.rows],
  )

  const members = [...stats].sort((a, b) => b.open - a.open)
  const busiest = members[0]
  const avgOpen = members.length ? members.reduce((s, m) => s + m.open, 0) / members.length : 0

  const changeRole = async (p: Profile, role: Role) => {
    if (p.id === user?.id && role !== "admin") {
      const ok = await confirm({
        title: "Turunkan peranmu sendiri?",
        description: "Kamu akan kehilangan akses admin. Pastikan ada admin lain.",
        confirmLabel: "Tetap ubah",
        danger: true,
      })
      if (!ok) return
    }
    try {
      await updateRow(
        "profiles",
        p.id,
        { role },
        { label: p.full_name, message: `mengubah peran "${p.full_name}" menjadi ${ROLE_META[role].label}` },
      )
      toast.success(`Peran ${p.full_name.split(" ")[0]} diubah menjadi ${ROLE_META[role].label}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengubah peran")
    }
  }

  const remove = async (p: Profile) => {
    const ok = await confirm({
      title: "Hapus anggota?",
      description: `${p.full_name} akan dihapus dari daftar tim.`,
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("profiles", p.id, { label: p.full_name })
      toast.success("Anggota dihapus")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Tim"
        title="Anggota Tim"
        description="Lihat siapa mengerjakan apa, seberapa padat beban kerjanya, dan atur hak akses setiap anggota. Peran Viewer cocok untuk tim lain yang hanya perlu melihat."
        actions={
          isAdmin ? (
            <Button icon={UserPlus} onClick={() => setForm({ open: true, profile: null })}>
              Tambah anggota
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <StatPill label="Anggota aktif" value={members.length} />
        <StatPill label="Admin" value={profiles.rows.filter((p) => p.role === "admin").length} tone="brown" />
        <StatPill label="Rata-rata tugas terbuka" value={avgOpen.toFixed(1).replace(".", ",")} tone="blue" />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr_1fr]">
        <ChartCard
          icon={Users}
          title="Beban kerja per anggota"
          subtitle="Jumlah tugas terbuka dan yang selesai 30 hari terakhir"
          table={{
            columns: ["Anggota", "Terbuka", "Terlambat", "Selesai 30 hari"],
            rows: members.map((m) => [m.p.full_name, m.open, m.overdue, m.done30]),
          }}
          insight={
            busiest && busiest.open > 0 ? (
              <>
                <b className="text-ink">{busiest.p.full_name}</b> memegang tugas terbuka paling banyak ({busiest.open}), sekitar{" "}
                {avgOpen ? String(Math.round((busiest.open / avgOpen) * 10) / 10).replace(".", ",") : 0} kali rata-rata tim. Pertimbangkan
                mengalihkan sebagian tugas ke anggota yang lebih longgar.
              </>
            ) : (
              "Beban kerja tim saat ini merata."
            )
          }
        >
          <Bars
            horizontal
            height={Math.max(240, members.length * 50)}
            data={members.map((m) => ({
              label: m.p.full_name.split(" ").slice(0, 2).join(" "),
              _range: `${m.p.full_name}, ${m.p.position || ROLE_META[m.p.role].label}`,
              _meta: `${m.overdue} terlambat. Ketepatan waktu ${m.done30 ? `${m.onTime}%` : "belum ada data"}.`,
              open: m.open,
              done: m.done30,
            }))}
            valueLabels
            categoryWidth={100}
            series={[
              { key: "open", name: "Terbuka" },
              { key: "done", name: "Selesai 30 hari" },
            ]}
          />
        </ChartCard>

        <Card className="p-5 sm:p-6">
          <CardHeader icon={ShieldCheck} title="Tentang peran" subtitle="Hak akses berlaku langsung setelah diubah" />
          <ul className="mt-4 space-y-3">
            {ROLES.map((r) => (
              <li key={r} className="flex items-start gap-3">
                <Badge tone={ROLE_META[r].tone} className="mt-0.5 w-24 justify-center">
                  {ROLE_META[r].label}
                </Badge>
                <span className="text-[13px] leading-relaxed text-ink-2">{ROLE_META[r].desc}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-2xl bg-surface-2 p-3.5 text-xs leading-relaxed text-ink-2 ring-1 ring-[var(--line)]">
            Anggota masuk dengan nama lengkap atau nama panggilan yang tercatat di sini, ditambah password tim. Huruf besar kecil tidak
            berpengaruh.
          </p>
        </Card>
      </div>

      {profiles.loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-56 rounded-3xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {members.map(({ p, open, overdue, done30, onTime }) => (
            <div key={p.id} className="card card-hover p-5">
              <div className="flex items-start gap-3">
                <Avatar name={p.full_name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold text-ink">
                    {p.full_name}
                    {p.id === user?.id ? <span className="ml-1.5 text-xs font-semibold text-ink-3">(kamu)</span> : null}
                  </p>
                  <p className="truncate text-xs text-ink-3">
                    Panggilan {p.nickname || p.full_name.split(" ")[0]}
                    <span className="mx-1 text-ink-3/50">|</span>
                    {p.position || "Belum ada jabatan"}
                  </p>
                  <p className="truncate text-xs text-ink-3">{p.division}</p>
                </div>
                <Badge tone={ROLE_META[p.role].tone}>{ROLE_META[p.role].label}</Badge>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  { label: "Terbuka", value: open },
                  { label: "Terlambat", value: overdue },
                  { label: "Selesai 30h", value: done30 },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-surface-2 py-2 ring-1 ring-[var(--line)]">
                    <p className="text-lg font-extrabold text-ink tabular-nums">{s.value}</p>
                    <p className="text-[10.5px] font-semibold text-ink-3">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-[11px] font-semibold text-ink-3">
                  <span>Ketepatan waktu</span>
                  <span>{done30 ? `${onTime}%` : "Belum ada data"}</span>
                </div>
                <Progress value={onTime} tone={onTime >= 80 ? "green" : onTime >= 50 ? "amber" : "red"} />
              </div>
              <div className="mt-4 flex items-center gap-3 border-t border-line pt-4 text-xs text-ink-2">
                {p.email ? (
                  <a href={`mailto:${p.email}`} className="inline-flex min-w-0 items-center gap-1 truncate hover:text-ink">
                    <Mail className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{p.email}</span>
                  </a>
                ) : null}
                {p.phone ? (
                  <a href={`tel:${p.phone}`} className="inline-flex shrink-0 items-center gap-1 hover:text-ink">
                    <Phone className="h-3.5 w-3.5" /> {p.phone}
                  </a>
                ) : null}
              </div>
              {isAdmin ? (
                <div className="mt-3 flex items-center gap-2">
                  <Select
                    value={p.role}
                    onChange={(e) => void changeRole(p, e.target.value as Role)}
                    className="h-9 text-xs"
                    aria-label={`Peran ${p.full_name}`}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_META[r].label}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Edit ${p.full_name}`}
                    onClick={() => setForm({ open: true, profile: p })}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  {p.id !== user?.id ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Hapus ${p.full_name}`}
                      onClick={() => void remove(p)}
                      className="text-rose-600"
                    >
                      <Trash className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {form.open ? (
        <MemberForm profile={form.profile} others={profiles.rows} onClose={() => setForm({ open: false, profile: null })} />
      ) : null}
    </div>
  )
}

function MemberForm({ profile, others, onClose }: { profile: Profile | null, others: Profile[], onClose: () => void }) {
  const [name, setName] = useState(profile?.full_name ?? "")
  const [nickname, setNickname] = useState(profile?.nickname ?? "")
  const [email, setEmail] = useState(profile?.email ?? "")
  const [position, setPosition] = useState(profile?.position ?? "")
  const [division, setDivision] = useState(profile?.division ?? DIVISIONS[0])
  const [phone, setPhone] = useState(profile?.phone ?? "")
  const [role, setRole] = useState<Role>(profile?.role ?? "operasional")
  const [saving, setSaving] = useState(false)

  const save = async () => {
    const full = titleCase(name)
    const nick = titleCase(nickname) || full.split(" ")[0]
    if (full.length < 3) return toast.error("Nama lengkap minimal 3 huruf")
    const rest = others.filter((o) => o.id !== profile?.id)
    for (const candidate of [full, nick]) {
      const hit = matchMember(candidate, rest)
      if (
        hit.status === "found" &&
        normName(candidate) &&
        [normName(hit.profile.full_name), normName(hit.profile.nickname)].includes(normName(candidate))
      ) {
        return toast.error(
          `"${candidate}" sudah dipakai ${hit.profile.full_name}. Gunakan nama atau panggilan lain agar login tidak tertukar.`,
        )
      }
    }
    setSaving(true)
    const payload = { full_name: full, nickname: nick, email: email.trim(), position: position.trim(), division, phone: phone.trim(), role }
    try {
      if (profile) {
        await updateRow("profiles", profile.id, payload, { label: full })
        toast.success("Data anggota diperbarui")
      } else {
        await insertRow("profiles", payload, { label: full })
        toast.success(`${nick} bisa langsung masuk dengan password tim`)
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan anggota")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={profile ? "Edit Anggota" : "Tambah Anggota"}
      description="Nama lengkap dan nama panggilan dipakai untuk login. Keduanya dianggap sama, dan huruf besar kecil tidak berpengaruh."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button icon={profile ? undefined : Plus} onClick={() => void save()} loading={saving}>
            {profile ? "Simpan" : "Tambah"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nama lengkap" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Nazril Ravi Pratama" />
        </Field>
        <Field label="Nama panggilan" hint="Kosongkan untuk memakai nama depan">
          <Input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="Contoh: Naz" />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Nomor HP">
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label="Jabatan">
          <Input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="Contoh: Field Engineer" />
        </Field>
        <Field label="Divisi">
          <Select value={division} onChange={(e) => setDivision(e.target.value)}>
            {[...new Set([division, ...DIVISIONS])].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Peran" className="sm:col-span-2">
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_META[r].label}, {ROLE_META[r].desc.toLowerCase()}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Modal>
  )
}
