import type { Profile } from "./types"

/**
 * Menyamakan penulisan nama agar "NAZRIL", " nazril ", "Nazríl" dan "nazril." dianggap sama.
 * Huruf diubah ke kecil, aksen dibuang, tanda baca jadi spasi, spasi ganda dirapikan.
 */
export function normName(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function titleCase(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(" ")
}

function distance(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (const [i, ca] of [...a].entries()) {
    const cur = [i + 1]
    for (const [j, cb] of [...b].entries()) {
      cur.push(Math.min(prev[j + 1] + 1, cur[j] + 1, prev[j] + (ca === cb ? 0 : 1)))
    }
    prev = cur
  }
  return prev[b.length]
}

/** Semua sebutan yang sah untuk seorang anggota: nama lengkap, panggilan, dan tiap kata nama lengkapnya. */
function aliasesOf(p: Profile): { exact: string[], tokens: string[] } {
  const full = normName(p.full_name)
  const nick = normName(p.nickname ?? "")
  const exact = [full, full.replace(/\s/g, ""), nick, nick.replace(/\s/g, "")].filter(Boolean)
  const tokens = full.split(" ").filter((t) => t.length >= 3)
  return { exact, tokens }
}

export type MatchResult = { status: "found", profile: Profile } | { status: "ambiguous", candidates: Profile[] } | { status: "none" }

function decide(list: Profile[]): MatchResult | null {
  const unique = [...new Map(list.map((p) => [p.id, p])).values()]
  if (unique.length === 1) return { status: "found", profile: unique[0] }
  if (unique.length > 1) return { status: "ambiguous", candidates: unique }
  return null
}

/**
 * Mencari anggota dari nama yang diketik, dari yang paling pasti ke yang paling longgar:
 * 1. Sama persis dengan nama lengkap atau panggilan
 * 2. Sama dengan salah satu kata di nama lengkap, misalnya nama depan
 * 3. Awalan nama lengkap atau panggilan, minimal 3 huruf
 * 4. Salah ketik satu sampai dua huruf
 * 5. Nama yang diketik lebih panjang dari nama terdaftar, misalnya terdaftar "Naz" lalu diketik "Nazril Ravi Pratama"
 */
export function matchMember(input: string, profiles: Profile[]): MatchResult {
  const q = normName(input)
  if (!q) return { status: "none" }
  const qCompact = q.replace(/\s/g, "")
  const data = profiles.map((p) => ({ p, ...aliasesOf(p) }))

  const exact = decide(data.filter((d) => d.exact.includes(q) || d.exact.includes(qCompact)).map((d) => d.p))
  if (exact) return exact

  const token = decide(data.filter((d) => d.tokens.includes(q)).map((d) => d.p))
  if (token) return token

  if (q.length >= 3) {
    const prefix = decide(data.filter((d) => d.exact.some((a) => a.startsWith(q))).map((d) => d.p))
    if (prefix) return prefix
  }

  if (q.length >= 4) {
    const tolerance = q.length >= 8 ? 2 : 1
    const fuzzy = decide(
      data
        .filter((d) => [...d.exact, ...d.tokens].some((a) => Math.abs(a.length - q.length) <= tolerance && distance(a, q) <= tolerance))
        .map((d) => d.p),
    )
    if (fuzzy) return fuzzy
  }

  const longer = data
    .map((d) => ({ p: d.p, len: Math.max(0, ...d.exact.filter((a) => a.length >= 3 && q.startsWith(a)).map((a) => a.length)) }))
    .filter((x) => x.len > 0)
  if (longer.length) {
    const best = Math.max(...longer.map((x) => x.len))
    const picked = decide(longer.filter((x) => x.len === best).map((x) => x.p))
    if (picked) return picked
  }

  return { status: "none" }
}
