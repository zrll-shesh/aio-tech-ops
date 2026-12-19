"use client"

import { useRef, useState, type DragEvent } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion } from "motion/react"
import { ChevronLeft, ChevronRight, ImageOff, UploadCloud, X } from "lucide-react"
import { useFileUrl } from "@/lib/files"
import { cn } from "@/lib/utils"

export function FileDrop({
  onFiles,
  accept,
  multiple,
  hint,
  disabled,
  compact,
}: {
  onFiles: (files: File[]) => void
  accept?: string
  multiple?: boolean
  hint?: string
  disabled?: boolean
  compact?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    if (disabled) return
    const files = Array.from(e.dataTransfer.files ?? [])
    if (files.length) onFiles(multiple ? files : files.slice(0, 1))
  }

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled) {
          e.preventDefault()
          input.current?.click()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-400/20",
        compact ? "gap-1 px-3 py-4" : "gap-2 px-4 py-8",
        over
          ? "border-brand-400 bg-brand-50 dark:bg-brand-950/50"
          : "border-line bg-surface-2/60 hover:border-brand-300 hover:bg-surface-2",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-xl bg-surface text-brand-700 ring-1 ring-[var(--line)] dark:text-brand-300",
          compact ? "h-8 w-8" : "h-11 w-11",
        )}
      >
        <UploadCloud className={compact ? "h-4 w-4" : "h-5 w-5"} />
      </span>
      <span className="text-sm font-semibold text-ink">
        {over ? "Lepaskan untuk mengunggah" : compact ? "Tambah foto" : "Klik atau seret file ke sini"}
      </span>
      {hint ? <span className="text-[11px] text-ink-3">{hint}</span> : null}
      <input
        ref={input}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length) onFiles(files)
          e.target.value = ""
        }}
      />
    </div>
  )
}

export function StoredImage({ refId, alt, className }: { refId: string, alt: string, className?: string }) {
  const { url, loading } = useFileUrl(refId)
  if (loading) return <div className={cn("skeleton", className)} />
  if (!url) {
    return (
      <div className={cn("flex items-center justify-center bg-surface-2 text-ink-3", className)}>
        <ImageOff className="h-5 w-5" />
      </div>
    )
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={cn("object-cover", className)} loading="lazy" />
}

export function Lightbox({
  refs,
  index,
  onClose,
  onIndex,
}: {
  refs: string[]
  index: number | null
  onClose: () => void
  onIndex: (i: number) => void
}) {
  if (typeof document === "undefined") return null
  return createPortal(
    <AnimatePresence>
      {index !== null && refs[index] ? (
        <motion.div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          {refs.length > 1 ? (
            <>
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={(e) => {
                  e.stopPropagation()
                  onIndex((index - 1 + refs.length) % refs.length)
                }}
                className="absolute left-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={(e) => {
                  e.stopPropagation()
                  onIndex((index + 1) % refs.length)
                }}
                className="absolute right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          ) : null}
          <motion.div
            key={refs[index]}
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            onClick={(e) => e.stopPropagation()}
          >
            <StoredImage refId={refs[index]} alt={`Foto ${index + 1}`} className="max-h-[82vh] max-w-[92vw] rounded-2xl object-contain" />
          </motion.div>
          <p className="absolute bottom-5 text-xs font-semibold text-white/70">
            {index + 1} dari {refs.length}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}
