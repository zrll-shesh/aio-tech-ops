"use client"

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react"
import Link from "next/link"
import { Loader2, type LucideIcon } from "lucide-react"
import { cn, avatarTone, initials } from "@/lib/utils"
import { DOT_CLASS, TONE_CLASS, type Tone } from "@/lib/constants"

/* Button */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "soft"
type ButtonSize = "sm" | "md" | "lg" | "icon"

const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-b from-brand-600 to-brand-800 text-white shadow-[0_1px_0_rgb(255_255_255/0.18)_inset,0_8px_20px_-10px_rgb(21_69_45/0.7)] hover:from-brand-500 hover:to-brand-700",
  secondary: "bg-surface text-ink border border-line hover:bg-surface-2 hover:border-brand-300/60",
  ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink",
  danger: "bg-rose-600 text-white hover:bg-rose-500 shadow-[0_8px_20px_-10px_rgb(225_29_72/0.7)]",
  soft: "bg-brand-50 text-brand-800 hover:bg-brand-100 dark:bg-brand-900/50 dark:text-brand-100 dark:hover:bg-brand-900",
}

const BTN_SIZE: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-xl",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-sm gap-2 rounded-2xl",
  icon: "h-9 w-9 rounded-xl",
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: LucideIcon
  loading?: boolean
}

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  loading,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]",
        BTN_VARIANT[variant],
        BTN_SIZE[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" strokeWidth={2.2} /> : null}
      {children}
    </button>
  )
}

const BTN_BASE =
  "inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(BTN_BASE, BTN_VARIANT[variant], BTN_SIZE[size], className)
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  icon: Icon,
  children,
  className,
  external,
  download,
  title,
  "aria-label": ariaLabel,
}: {
  href: string
  title?: string
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: LucideIcon
  children?: ReactNode
  className?: string
  external?: boolean
  download?: string
  "aria-label"?: string
}) {
  const content = (
    <>
      {Icon ? <Icon className="h-4 w-4" strokeWidth={2.2} /> : null}
      {children}
    </>
  )
  if (external || download !== undefined) {
    return (
      <a
        href={href}
        className={buttonClass(variant, size, className)}
        aria-label={ariaLabel}
        title={title}
        download={download}
        {...(external && /^(https?:|blob:)/.test(href) ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {content}
      </a>
    )
  }
  return (
    <Link href={href} className={buttonClass(variant, size, className)} aria-label={ariaLabel} title={title}>
      {content}
    </Link>
  )
}

/* Badge */

export function Badge({
  tone = "slate",
  children,
  dot,
  className,
}: {
  tone?: Tone
  children: ReactNode
  dot?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset",
        TONE_CLASS[tone],
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASS[tone])} /> : null}
      {children}
    </span>
  )
}

/* Card */

export function Card({
  children,
  className,
  hover,
  as: As = "div",
}: {
  children: ReactNode
  className?: string
  hover?: boolean
  as?: "div" | "section" | "article"
}) {
  return <As className={cn("card", hover && "card-hover", className)}>{children}</As>
}

export function CardHeader({
  icon: Icon,
  title,
  subtitle,
  action,
  className,
}: {
  icon?: LucideIcon
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-x-3 gap-y-3", className)}>
      <div className="flex min-w-[min(100%,13rem)] flex-1 items-start gap-3">
        {Icon ? (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
            <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
          </div>
        ) : null}
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold tracking-tight text-ink">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/* Avatar */

export function Avatar({ name, size = "md", className }: { name: string, size?: "xs" | "sm" | "md" | "lg" | "xl", className?: string }) {
  const sizes = {
    xs: "h-6 w-6 text-[9px] tracking-tight",
    sm: "h-8 w-8 text-[11px]",
    md: "h-10 w-10 text-xs",
    lg: "h-12 w-12 text-sm",
    xl: "h-16 w-16 text-lg",
  }
  return (
    <div
      title={name}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-[var(--surface)]",
        avatarTone(name),
        sizes[size],
        className,
      )}
    >
      {initials(name)}
    </div>
  )
}

export function AvatarStack({ names, max = 4 }: { names: string[], max?: number }) {
  const shown = names.slice(0, max)
  const rest = names.length - shown.length
  return (
    <div className="flex items-center -space-x-1">
      {shown.map((n, i) => (
        <Avatar key={`${n}-${i}`} name={n} size="xs" />
      ))}
      {rest > 0 ? (
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold text-ink-2 ring-2 ring-[var(--surface)]">
          +{rest}
        </div>
      ) : null}
    </div>
  )
}

/* Form */

const fieldBase =
  "w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-ink-3 transition focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-400/15 disabled:opacity-60"

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "h-10", className)} {...rest} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-24 py-2.5 leading-relaxed", className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(fieldBase, "h-10 appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9", className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%237b8a80' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
      }}
      {...rest}
    >
      {children}
    </select>
  )
}

export function Field({
  label,
  hint,
  children,
  className,
  required,
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
  required?: boolean
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-ink-2">
        {label}
        {required ? <span className="text-rose-500">*</span> : null}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-ink-3">{hint}</span> : null}
    </label>
  )
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-700",
      )}
    >
      <span
        className={cn(
          "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-[22px]" : "translate-x-0.5",
        )}
      />
    </button>
  )
}

/* Misc */

export function Progress({ value, tone = "green", className }: { value: number, tone?: Tone, className?: string }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-[var(--line)]", className)}>
      <div className={cn("h-full rounded-full transition-all duration-700", DOT_CLASS[tone])} style={{ width: `${v}%` }} />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-xl", className)} />
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="relative mb-4">
        <div className="absolute inset-0 rounded-2xl bg-brand-400/20 blur-xl" />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-leaf-100 text-brand-700 ring-1 ring-brand-200/60 dark:from-brand-900 dark:to-brand-950 dark:text-brand-200 dark:ring-brand-800">
          <Icon className="h-6 w-6" />
        </div>
      </div>
      <p className="text-sm font-bold text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-3">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="mb-2 text-[11px] font-bold tracking-[0.18em] text-brand-600 uppercase dark:text-brand-300">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-[28px]">{title}</h1>
        {description ? <p className="mt-2 text-sm leading-relaxed text-ink-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T
  options: { value: T, label: string }[]
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={cn("inline-flex items-center gap-0.5 rounded-xl border border-line bg-surface-2 p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-[10px] px-3 py-1.5 text-xs font-semibold transition-all",
            value === o.value ? "bg-brand-700 text-white shadow-sm dark:bg-brand-600" : "text-ink-2 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Cari",
  className,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={cn("relative", className)}>
      <svg
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  )
}

export function StatPill({ label, value, tone = "green" }: { label: string, value: ReactNode, tone?: Tone }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
      <span className={cn("h-2 w-2 rounded-full", DOT_CLASS[tone])} />
      <span className="text-xs text-ink-3">{label}</span>
      <span className="text-sm font-bold text-ink">{value}</span>
    </div>
  )
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-[var(--line)]", className)} />
}

export function Sep() {
  return <span aria-hidden className="mx-1.5 inline-block h-3 w-px translate-y-0.5 bg-[var(--line)]" />
}
