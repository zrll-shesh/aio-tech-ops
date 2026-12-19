"use client"

import { Languages } from "lucide-react"
import { setLang, useLang, type Lang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const OPTIONS: { value: Lang, label: string, full: string }[] = [
  { value: "id", label: "ID", full: "Bahasa Indonesia" },
  { value: "en", label: "EN", full: "English" },
]

/** Tombol ganti bahasa. Teksnya tidak ikut diterjemahkan agar selalu terbaca di kedua bahasa. */
export function LangToggle({ variant = "pill", className }: { variant?: "pill" | "glass" | "segmented", className?: string }) {
  const lang = useLang()

  if (variant === "segmented") {
    return (
      <div data-no-translate className={cn("grid grid-cols-2 gap-2", className)}>
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => o.value !== lang && setLang(o.value)}
            className={cn(
              "flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-sm font-semibold transition",
              lang === o.value
                ? "border-brand-400 bg-brand-50 text-brand-800 ring-4 ring-brand-400/10 dark:bg-brand-900/40 dark:text-brand-100"
                : "border-line text-ink-2 hover:bg-surface-2",
            )}
          >
            <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] font-extrabold text-ink-2 ring-1 ring-[var(--line)]">
              {o.label}
            </span>
            {o.full}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div
      data-no-translate
      role="group"
      aria-label="Language / Bahasa"
      className={cn(
        "flex h-11 items-center gap-0.5 rounded-2xl p-1",
        variant === "glass" ? "bg-white/15 ring-1 ring-white/25 backdrop-blur-md" : "border border-line bg-surface",
        className,
      )}
    >
      <Languages className={cn("mx-1.5 h-4 w-4", variant === "glass" ? "text-white/80" : "text-ink-3")} />
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={lang === o.value}
          title={o.full}
          onClick={() => o.value !== lang && setLang(o.value)}
          className={cn(
            "h-full rounded-xl px-2.5 text-xs font-extrabold transition",
            lang === o.value
              ? variant === "glass"
                ? "bg-white text-brand-800"
                : "bg-brand-600 text-white shadow-sm"
              : variant === "glass"
                ? "text-white/80 hover:text-white"
                : "text-ink-3 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
