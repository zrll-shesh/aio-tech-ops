import { fmtDate } from "./utils"

/** Ubah nomor lokal seperti 0812 3456 7890 atau +62 812 menjadi format wa.me (628...). */
export function waNumber(phone: string | null | undefined): string | null {
  if (!phone) return null
  let digits = phone.replace(/\D/g, "")
  if (!digits) return null
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`
  else if (digits.startsWith("8")) digits = `62${digits}`
  return digits.length >= 10 && digits.length <= 15 ? digits : null
}

/** Tautan WhatsApp dengan pesan terisi. Tanpa nomor valid, WhatsApp akan meminta memilih kontak. */
export function waLink(phone: string | null | undefined, text: string): string {
  const n = waNumber(phone)
  const q = `text=${encodeURIComponent(text)}`
  return n ? `https://wa.me/${n}?${q}` : `https://wa.me/?${q}`
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name
}

export function taskReminder(t: { title: string, due_date: string | null, description?: string }, assignee: string, sender: string) {
  const due = t.due_date ? `, tenggatnya ${fmtDate(t.due_date, "EEEE, d MMMM yyyy")}` : ""
  return [
    `Halo ${firstName(assignee)}, ini pengingat dari ${firstName(sender)} di tim operasional AIO Tech.`,
    "",
    `Tugas: ${t.title}${due}.`,
    t.description ? `Catatan: ${t.description}` : "",
    "",
    "Kabari progresnya ya, terima kasih.",
  ]
    .filter((l, i, arr) => l !== "" || arr[i - 1] !== "")
    .join("\n")
    .trim()
}

export function loanReminder(
  l: { quantity: number, due_date: string },
  itemName: string,
  unit: string,
  borrower: string,
  sender: string,
  late: boolean,
) {
  return [
    `Halo ${firstName(borrower)}, ini pengingat dari ${firstName(sender)} di tim operasional AIO Tech.`,
    "",
    `Peminjaman ${itemName} sebanyak ${l.quantity} ${unit} ${late ? "sudah melewati tenggat" : "akan jatuh tempo pada"} ${fmtDate(l.due_date, "EEEE, d MMMM yyyy")}.`,
    "Mohon dikembalikan ke gudang atau kabari jika masih dipakai. Terima kasih.",
  ].join("\n")
}
