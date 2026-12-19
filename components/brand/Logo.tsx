import { cn } from "@/lib/utils"
import { LOGO_ACCENT_PATH, LOGO_FRAME_PATH, LOGO_VIEWBOX } from "./logo-paths"

export function LogoMark({
  variant = "color",
  className,
  title = "AIO Tech",
}: {
  variant?: "color" | "light" | "mono"
  className?: string
  title?: string
}) {
  const palette = {
    color: { frame: "#5f351c", accent: "#779b6d" },
    light: { frame: "#f3eadb", accent: "#a9d49c" },
    mono: { frame: "currentColor", accent: "currentColor" },
  }[variant]
  return (
    <svg viewBox={LOGO_VIEWBOX} className={cn("h-8 w-auto", className)} role="img" aria-label={title}>
      <path d={LOGO_FRAME_PATH} fill={palette.frame} fillRule="evenodd" />
      <path d={LOGO_ACCENT_PATH} fill={palette.accent} fillRule="evenodd" />
    </svg>
  )
}

export function LogoLockup({ variant = "color", className }: { variant?: "color" | "light", className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark variant={variant} className="h-8" />
      <div className="leading-none">
        <p className={cn("text-[17px] font-extrabold tracking-tight", variant === "light" ? "text-white" : "text-ink")}>AIO Tech</p>
        <p
          className={cn(
            "mt-1 text-[10px] font-semibold tracking-[0.16em] uppercase",
            variant === "light" ? "text-leaf-300/80" : "text-ink-3",
          )}
        >
          Operations Hub
        </p>
      </div>
    </div>
  )
}
