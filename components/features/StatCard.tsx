"use client"

import { motion } from "motion/react"
import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Sparkline } from "@/components/charts/Charts"
import { CountUp } from "@/components/ui/CountUp"

export function StatCard({
  icon: Icon,
  label,
  value,
  delta,
  deltaLabel,
  spark,
  index = 0,
  tone = "green",
  invert = false,
}: {
  icon: LucideIcon
  label: string
  value: string | number
  delta?: number
  deltaLabel?: string
  spark?: number[]
  index?: number
  tone?: "green" | "brown"
  invert?: boolean
}) {
  const up = (delta ?? 0) > 0
  const good = invert ? !up : up
  const flat = !delta
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 * index, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="card card-hover relative flex flex-col overflow-hidden p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 sm:rounded-2xl",
            tone === "green"
              ? "bg-gradient-to-br from-brand-50 to-leaf-100 text-brand-700 ring-1 ring-brand-100 dark:from-brand-900 dark:to-brand-950 dark:text-brand-200 dark:ring-brand-800"
              : "bg-gradient-to-br from-earth-50 to-earth-100 text-earth-700 ring-1 ring-earth-100 dark:from-earth-800/60 dark:to-earth-800/20 dark:text-earth-100 dark:ring-earth-700/40",
          )}
        >
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
        {spark && spark.length > 1 ? (
          <div className="pointer-events-none h-9 w-[52%] max-w-28 opacity-90">
            <Sparkline values={spark} height={36} />
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-[12.5px] leading-snug font-semibold text-ink-2 sm:mt-4 sm:text-[13px]">{label}</p>
      <p className="mt-1 truncate text-2xl leading-tight font-extrabold tracking-tight text-ink tabular-nums sm:text-[28px]">
        <CountUp value={value} />
      </p>
      {deltaLabel !== undefined ? (
        <p
          className={cn(
            "mt-auto flex items-start gap-1 pt-2 text-[11px] leading-snug font-semibold",
            flat ? "text-ink-3" : good ? "text-brand-600 dark:text-brand-300" : "text-rose-600 dark:text-rose-300",
          )}
        >
          <span className="mt-px shrink-0">
            {flat ? <Minus className="h-3 w-3" /> : up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          </span>
          <span className="line-clamp-2">{deltaLabel}</span>
        </p>
      ) : null}
    </motion.div>
  )
}
