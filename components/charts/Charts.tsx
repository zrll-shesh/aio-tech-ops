"use client"

import { useMemo, useState, type ReactNode } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Lightbulb, Table2 } from "lucide-react"
import { useTheme } from "@/lib/theme"
import { cn, fmtNumber } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"
import { Card, CardHeader } from "@/components/ui/primitives"

/* Palet kategorikal tervalidasi (aman untuk buta warna) */
const PALETTE = {
  light: ["#1a7f4b", "#3d6fd6", "#b57a12", "#a34b9c"],
  dark: ["#2fa86c", "#5b8def", "#c48a22", "#c166b6"],
}

/* Skala berurutan satu warna untuk heatmap */
const SEQ = {
  light: ["#eef3ee", "#c6e3cf", "#86c49c", "#3f9a66", "#1a6b40"],
  dark: ["#16231c", "#1d4a31", "#257a4c", "#35a86a", "#7fd6a2"],
}

export function useChartTheme() {
  const { resolved } = useTheme()
  const dark = resolved === "dark"
  return {
    dark,
    series: dark ? PALETTE.dark : PALETTE.light,
    seq: dark ? SEQ.dark : SEQ.light,
    grid: dark ? "#1c2b23" : "#e8eee7",
    axis: dark ? "#74867a" : "#7b8a80",
    ink: dark ? "#ecf3ee" : "#0f1f16",
    ink2: dark ? "#a9b8ae" : "#4a5a50",
    surface: dark ? "#0f1a14" : "#ffffff",
    cursor: dark ? "rgba(255,255,255,0.06)" : "rgba(15,31,22,0.05)",
    neutral: dark ? "#5b6b62" : "#b8c4bc",
    warn: dark ? "#e0a33a" : "#b57a12",
    critical: dark ? "#fb7185" : "#e11d48",
  }
}

export interface SeriesDef {
  key: string
  name: string
  color?: string
}

export interface RefLineDef {
  y: number
  label: string
  tone?: "warn" | "neutral"
}

type Row = Record<string, string | number | boolean | null | undefined>

interface TooltipEntry {
  name?: string | number
  value?: number | string | null
  color?: string
  dataKey?: string | number
  payload?: Row
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null)

function ChartTooltip({
  active,
  payload,
  label,
  unit,
  average,
  showTotal,
}: {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string | number
  unit?: string
  average?: number | null
  showTotal?: boolean
}) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0]?.payload ?? {}
  const header = (row._range as string | undefined) ?? (label !== undefined && label !== "" ? String(label) : "")
  const values = payload.map((p) => num(p.value))
  const total = values.reduce<number>((s, v) => s + (v ?? 0), 0)
  const multi = payload.length > 1
  const single = !multi ? values[0] : null
  const diff = average && single !== null ? Math.round(((single - average) / average) * 100) : null
  const u = unit ? ` ${unit}` : ""
  return (
    <div className="max-w-64 min-w-44 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-xl">
      {header ? <p className="mb-2 text-[11px] leading-snug font-semibold text-ink-3">{header}</p> : null}
      <div className="space-y-1.5">
        {payload.map((p, i) => {
          const v = values[i]
          return (
            <div key={`${p.dataKey ?? i}`} className="flex items-center gap-2 text-xs">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
              <span className="truncate text-ink-2">{p.name}</span>
              <span className="ml-auto pl-3 font-bold whitespace-nowrap text-ink tabular-nums">
                {v === null ? "Tidak ada data" : `${fmtNumber(v)}${u}`}
                {multi && showTotal && v !== null && total > 0 ? (
                  <span className="ml-1 font-medium text-ink-3">({Math.round((v / total) * 100)}%)</span>
                ) : null}
              </span>
            </div>
          )
        })}
      </div>
      {multi && showTotal ? (
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-xs">
          <span className="text-ink-3">Total</span>
          <span className="font-bold text-ink tabular-nums">
            {fmtNumber(total)}
            {u}
          </span>
        </div>
      ) : null}
      {diff !== null ? (
        <p className={cn("mt-2 border-t border-line pt-2 text-[11px] font-semibold", diff >= 0 ? "text-ink-2" : "text-ink-3")}>
          {diff === 0
            ? "Sama dengan rata-rata"
            : `${Math.abs(diff)}% ${diff > 0 ? "di atas" : "di bawah"} rata-rata (${fmtNumber(average ?? 0)}${u})`}
        </p>
      ) : null}
      {row._meta ? <p className="mt-2 border-t border-line pt-2 text-[11px] leading-snug text-ink-3">{String(row._meta)}</p> : null}
    </div>
  )
}

/* Legenda statis */

export function Legend({ items }: { items: { name: string, color: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {items.map((it) => (
        <span key={it.name} className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2">
          <span className="h-2 w-2 rounded-full" style={{ background: it.color }} />
          {it.name}
        </span>
      ))}
    </div>
  )
}

/* Legenda interaktif: klik untuk menyembunyikan atau menampilkan seri */

function InteractiveLegend({
  series,
  colors,
  hidden,
  onToggle,
  summary,
  unit,
}: {
  series: SeriesDef[]
  colors: string[]
  hidden: string[]
  onToggle: (key: string) => void
  summary: Record<string, string>
  unit?: string
}) {
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      {series.map((s, i) => {
        const off = hidden.includes(s.key)
        return (
          <button
            key={s.key}
            type="button"
            aria-pressed={!off}
            onClick={() => onToggle(s.key)}
            title={off ? `Tampilkan ${s.name}` : `Sembunyikan ${s.name}`}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition",
              off ? "border-dashed border-line text-ink-3 opacity-60" : "border-line bg-surface hover:bg-surface-2",
            )}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: off ? "transparent" : colors[i], boxShadow: `inset 0 0 0 2px ${colors[i]}` }}
            />
            <span className={cn("font-semibold", off ? "line-through" : "text-ink-2")}>{s.name}</span>
            {summary[s.key] ? (
              <span className="font-bold text-ink tabular-nums">
                {summary[s.key]}
                {unit && summary[s.key] !== "Tidak ada data" ? ` ${unit}` : ""}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

function useHidden() {
  const [hidden, setHidden] = useState<string[]>([])
  const toggle = (key: string) => setHidden((h) => (h.includes(key) ? h.filter((k) => k !== key) : [...h, key]))
  return { hidden, toggle }
}

function summarize(data: Row[], series: SeriesDef[], mode: "total" | "avg") {
  const out: Record<string, string> = {}
  series.forEach((s) => {
    const vals = data.map((r) => num(r[s.key])).filter((v): v is number => v !== null)
    if (!vals.length) {
      out[s.key] = "Tidak ada data"
      return
    }
    const total = vals.reduce((a, b) => a + b, 0)
    out[s.key] = mode === "total" ? fmtNumber(total) : `rata ${fmtNumber(total / vals.length)}`
  })
  return out
}

/* Ringkasan angka di atas grafik */

export interface ChartStat {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: "default" | "good" | "warn" | "bad"
}

export function ChartStats({ items }: { items: ChartStat[] }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((s) => (
        <div key={s.label} className="min-w-0 rounded-xl bg-surface-2 px-3 py-2.5 ring-1 ring-[var(--line)] ring-inset">
          <p className="truncate text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{s.label}</p>
          <p
            className={cn(
              "mt-0.5 truncate text-base font-extrabold tabular-nums",
              s.tone === "good"
                ? "text-brand-700 dark:text-brand-300"
                : s.tone === "warn"
                  ? "text-amber-700 dark:text-amber-300"
                  : s.tone === "bad"
                    ? "text-rose-600 dark:text-rose-300"
                    : "text-ink",
            )}
          >
            {s.value}
          </p>
          {s.hint ? <p className="truncate text-[11px] text-ink-3">{s.hint}</p> : null}
        </div>
      ))}
    </div>
  )
}

/* Kartu chart dengan ringkasan, insight, dan tampilan tabel */

export function ChartCard({
  icon,
  title,
  subtitle,
  action,
  insight,
  table,
  children,
  className,
  legend,
  stats,
}: {
  icon?: LucideIcon
  title: string
  subtitle?: string
  action?: ReactNode
  insight?: ReactNode
  table?: { columns: string[], rows: (string | number)[][] }
  children: ReactNode
  className?: string
  legend?: ReactNode
  stats?: ChartStat[]
}) {
  const [showTable, setShowTable] = useState(false)
  return (
    <Card className={cn("flex min-w-0 flex-col p-5 sm:p-6", className)}>
      <CardHeader
        icon={icon}
        title={title}
        subtitle={subtitle}
        action={
          <div className="flex items-center gap-2">
            {action}
            {table ? (
              <button
                type="button"
                onClick={() => setShowTable((v) => !v)}
                title={showTable ? "Tampilkan grafik" : "Tampilkan tabel"}
                aria-label={showTable ? "Tampilkan grafik" : "Tampilkan tabel"}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg border border-line transition",
                  showTable ? "bg-brand-700 text-white" : "text-ink-3 hover:text-ink",
                )}
              >
                <Table2 className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        }
      />
      <div className="mt-4">{stats && stats.length ? <ChartStats items={stats} /> : null}</div>
      {legend ? <div className="mb-3">{legend}</div> : null}
      <div className="min-w-0 flex-1">
        {showTable && table ? (
          <div className="scroll-thin max-h-80 overflow-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-surface-2">
                <tr>
                  {table.columns.map((c) => (
                    <th key={c} className="px-3 py-2 font-semibold whitespace-nowrap text-ink-2">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i} className="border-t border-line">
                    {r.map((v, j) => (
                      <td key={j} className={cn("px-3 py-2 text-ink", j > 0 && "tabular-nums")}>
                        {typeof v === "number" ? fmtNumber(v) : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
      {insight ? (
        <div className="mt-5 flex gap-3 rounded-2xl bg-surface-2 p-4 ring-1 ring-[var(--line)] ring-inset">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-earth-500" />
          <div className="text-[13px] leading-relaxed text-ink-2">{insight}</div>
        </div>
      ) : null}
    </Card>
  )
}

function refColor(r: RefLineDef, t: ReturnType<typeof useChartTheme>) {
  return r.tone === "warn" ? t.warn : t.axis
}

function refLineNodes(refLines: RefLineDef[], t: ReturnType<typeof useChartTheme>, horizontal = false) {
  return refLines.map((r) => {
    const common = { stroke: refColor(r, t), strokeDasharray: "5 4", strokeWidth: 1.5, ifOverflow: "extendDomain" as const }
    return horizontal ? <ReferenceLine key={r.label} x={r.y} {...common} /> : <ReferenceLine key={r.label} y={r.y} {...common} />
  })
}

function RefLegend({ lines, unit }: { lines: RefLineDef[], unit?: string }) {
  const t = useChartTheme()
  if (!lines.length) return null
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {lines.map((r) => (
        <span key={r.label} className="inline-flex items-center gap-2 text-[11px] font-semibold text-ink-2">
          <span className="inline-block w-5 border-t-2 border-dashed" style={{ borderColor: refColor(r, t) }} />
          {r.label}
          {/\d/.test(r.label) ? "" : ` ${fmtNumber(r.y)}`}
          {unit ? ` ${unit}` : ""}
        </span>
      ))}
    </div>
  )
}

const shortTick = (v: unknown) => {
  const s = String(v ?? "")
  return s.length > 10 ? s.split(" ")[0] : s
}

/* Grafik garis atau area dengan crosshair, legenda interaktif, garis acuan, dan penanda puncak */

export function TrendChart({
  data,
  series,
  height = 260,
  area = false,
  unit,
  summary = "total",
  refLines = [],
  showAverage = false,
  markPeak = false,
}: {
  data: Row[]
  series: SeriesDef[]
  height?: number
  area?: boolean
  unit?: string
  summary?: "total" | "avg"
  refLines?: RefLineDef[]
  showAverage?: boolean
  markPeak?: boolean
}) {
  const t = useChartTheme()
  const { hidden, toggle } = useHidden()
  const colors = series.map((s, i) => s.color ?? t.series[i % t.series.length])
  const visible = series.filter((s) => !hidden.includes(s.key))
  const sums = useMemo(() => summarize(data, series, summary), [data, series, summary])

  const single = visible.length === 1 ? visible[0] : null
  const singleVals = single ? data.map((r) => num(r[single.key])).filter((v): v is number => v !== null) : []
  const average = single && singleVals.length ? Math.round((singleVals.reduce((a, b) => a + b, 0) / singleVals.length) * 10) / 10 : null
  const peak = useMemo(() => {
    if (!markPeak || !single) return null
    let best: { label: string, value: number } | null = null
    data.forEach((r) => {
      const v = num(r[single.key])
      if (v !== null && (!best || v > best.value)) best = { label: String(r.label), value: v }
    })
    return best as { label: string, value: number } | null
  }, [data, single, markPeak])

  const lines: RefLineDef[] = [
    ...refLines,
    ...(showAverage && average !== null ? [{ y: average, label: `Rata-rata ${fmtNumber(average)}`, tone: "neutral" as const }] : []),
  ]

  const common = { data, margin: { top: 16, right: 14, bottom: 0, left: -18 } }
  const axes = (
    <>
      <CartesianGrid stroke={t.grid} vertical={false} />
      <XAxis
        dataKey="label"
        tickLine={false}
        axisLine={false}
        tick={{ fill: t.axis, fontSize: 11 }}
        dy={8}
        interval="preserveStartEnd"
        minTickGap={18}
      />
      <YAxis tickLine={false} axisLine={false} tick={{ fill: t.axis, fontSize: 11 }} allowDecimals={false} width={44} />
      <Tooltip
        cursor={{ stroke: t.axis, strokeWidth: 1, strokeDasharray: "4 4" }}
        content={(props) => (
          <ChartTooltip
            active={props.active}
            payload={props.payload as unknown as TooltipEntry[]}
            label={props.label as string}
            unit={unit}
            average={average}
            showTotal={visible.length > 1 && summary === "total"}
          />
        )}
      />
      {refLineNodes(lines, t)}
      {peak && single ? (
        <ReferenceDot
          x={peak.label}
          y={peak.value}
          r={5}
          fill={colors[series.findIndex((s) => s.key === single.key)]}
          stroke={t.surface}
          strokeWidth={2}
          label={{ value: `Puncak ${fmtNumber(peak.value)}`, position: "top", fill: t.ink2, fontSize: 10.5, fontWeight: 700, offset: 8 }}
        />
      ) : null}
    </>
  )

  return (
    <div className="w-full">
      {series.length > 1 ? (
        <InteractiveLegend series={series} colors={colors} hidden={hidden} onToggle={toggle} summary={sums} unit={unit} />
      ) : null}
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          {area ? (
            <AreaChart {...common}>
              <defs>
                {series.map((s, i) => (
                  <linearGradient key={s.key} id={`grad-${s.key.replace(/\W/g, "")}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={colors[i]} stopOpacity={0.22} />
                    <stop offset="1" stopColor={colors[i]} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              {axes}
              {series.map((s, i) => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  hide={hidden.includes(s.key)}
                  stroke={colors[i]}
                  strokeWidth={2}
                  fill={`url(#grad-${s.key.replace(/\W/g, "")})`}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: t.surface }}
                  connectNulls
                  animationDuration={900}
                />
              ))}
            </AreaChart>
          ) : (
            <LineChart {...common}>
              {axes}
              {series.map((s, i) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  hide={hidden.includes(s.key)}
                  stroke={colors[i]}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: t.surface }}
                  connectNulls
                  animationDuration={900}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      <RefLegend lines={lines} unit={unit} />
    </div>
  )
}

/* Grafik batang dengan label nilai, legenda interaktif, dan pewarnaan status per batang */

export function Bars({
  data,
  series,
  height = 260,
  horizontal = false,
  unit,
  valueLabels = false,
  refLines = [],
  showAverage = false,
  cellColor,
  categoryWidth = 110,
  labelZero = false,
}: {
  data: Row[]
  series: SeriesDef[]
  height?: number
  horizontal?: boolean
  unit?: string
  valueLabels?: boolean
  refLines?: RefLineDef[]
  showAverage?: boolean
  cellColor?: (row: Row, seriesKey: string) => string | undefined
  categoryWidth?: number
  labelZero?: boolean
}) {
  const t = useChartTheme()
  const { hidden, toggle } = useHidden()
  const colors = series.map((s, i) => s.color ?? t.series[i % t.series.length])
  const visible = series.filter((s) => !hidden.includes(s.key))
  const sums = useMemo(() => summarize(data, series, "total"), [data, series])

  const single = visible.length === 1 ? visible[0] : null
  const vals = single ? data.map((r) => num(r[single.key])).filter((v): v is number => v !== null) : []
  const average = single && vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null
  const lines: RefLineDef[] = [
    ...refLines,
    ...(showAverage && average !== null ? [{ y: average, label: `Rata-rata ${fmtNumber(average)}`, tone: "neutral" as const }] : []),
  ]

  return (
    <div className="w-full">
      {series.length > 1 ? (
        <InteractiveLegend series={series} colors={colors} hidden={hidden} onToggle={toggle} summary={sums} unit={unit} />
      ) : null}
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout={horizontal ? "vertical" : "horizontal"}
            margin={{
              top: valueLabels && !horizontal ? 20 : 12,
              right: valueLabels && horizontal ? 40 : 14,
              bottom: 0,
              left: horizontal ? 4 : -18,
            }}
            barGap={2}
            barCategoryGap={horizontal ? "26%" : "30%"}
          >
            <CartesianGrid stroke={t.grid} vertical={horizontal} horizontal={!horizontal} />
            {horizontal ? (
              <>
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: t.axis, fontSize: 11 }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: t.axis, fontSize: 11 }}
                  width={categoryWidth}
                />
              </>
            ) : (
              <>
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: t.axis, fontSize: 11 }}
                  dy={8}
                  interval={data.length <= 8 ? 0 : "preserveStartEnd"}
                  minTickGap={6}
                  tickFormatter={data.length <= 8 ? shortTick : undefined}
                />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: t.axis, fontSize: 11 }} allowDecimals={false} width={44} />
              </>
            )}
            <Tooltip
              cursor={{ fill: t.cursor }}
              content={(props) => (
                <ChartTooltip
                  active={props.active}
                  payload={props.payload as unknown as TooltipEntry[]}
                  label={props.label as string}
                  unit={unit}
                  average={showAverage ? average : null}
                  showTotal={visible.length > 1}
                />
              )}
            />
            {refLineNodes(lines, t, horizontal)}
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.name}
                hide={hidden.includes(s.key)}
                fill={colors[i]}
                radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
                maxBarSize={horizontal ? 18 : 30}
                animationDuration={800}
              >
                {cellColor ? data.map((row, j) => <Cell key={j} fill={cellColor(row, s.key) ?? colors[i]} />) : null}
                {valueLabels ? (
                  <LabelList
                    dataKey={s.key}
                    position={horizontal ? "right" : "top"}
                    offset={6}
                    fill={t.ink2}
                    fontSize={10.5}
                    fontWeight={700}
                    formatter={(v: unknown) => (typeof v === "number" && (v > 0 || labelZero) ? fmtNumber(v) : "")}
                  />
                ) : null}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <RefLegend lines={lines} unit={unit} />
    </div>
  )
}

/* Donut dengan persentase */

export function Donut({
  data,
  height = 200,
  centerValue,
  centerLabel,
  unit,
}: {
  data: { name: string, value: number, color: string }[]
  height?: number
  centerValue: ReactNode
  centerLabel: string
  unit?: string
}) {
  const t = useChartTheme()
  const total = data.reduce((s, d) => s + d.value, 0)
  const rows =
    total > 0
      ? data.map((d) => ({
          ...d,
          _meta: `${Math.round((d.value / total) * 100)} persen dari ${fmtNumber(total)}${unit ? ` ${unit}` : ""}`,
        }))
      : [{ name: "Kosong", value: 1, color: t.grid }]
  return (
    <div className="relative w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={rows}
            dataKey="value"
            nameKey="name"
            innerRadius="68%"
            outerRadius="96%"
            paddingAngle={total > 0 ? 2 : 0}
            stroke={t.surface}
            strokeWidth={2}
            cornerRadius={4}
            startAngle={90}
            endAngle={-270}
            animationDuration={900}
          >
            {rows.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          {total > 0 ? (
            <Tooltip
              content={(props) => <ChartTooltip active={props.active} payload={props.payload as unknown as TooltipEntry[]} unit={unit} />}
            />
          ) : null}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold tracking-tight text-ink tabular-nums">{centerValue}</span>
        <span className="text-[11px] font-medium text-ink-3">{centerLabel}</span>
      </div>
    </div>
  )
}

export function DonutLegend({ data, unit }: { data: { name: string, value: number, color: string }[], unit?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.name} className="text-sm">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="text-ink-2">{d.name}</span>
            <span className="ml-auto pl-3 font-bold text-ink tabular-nums">
              {fmtNumber(d.value)}
              {unit ? <span className="text-xs font-semibold text-ink-3"> {unit}</span> : null}
            </span>
          </div>
          <div className="mt-1 ml-5 flex items-center gap-2">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full" style={{ width: `${total ? (d.value / total) * 100 : 0}%`, background: d.color }} />
            </div>
            <span className="w-9 text-right text-[11px] font-semibold text-ink-3 tabular-nums">
              {total ? Math.round((d.value / total) * 100) : 0}%
            </span>
          </div>
        </li>
      ))}
    </ul>
  )
}

/* Heatmap kalender: satu kolom per minggu, satu baris per hari */

export function CalendarHeatmap({ days, unit = "aktivitas" }: { days: { date: Date, value: number, detail?: string }[], unit?: string }) {
  const t = useChartTheme()
  const [hover, setHover] = useState<{ date: Date, value: number, detail?: string } | null>(null)
  const max = Math.max(1, ...days.map((d) => d.value))
  const level = (v: number) => (v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)))
  const firstDow = days.length ? (days[0].date.getDay() + 6) % 7 : 0
  const cells: ({ date: Date, value: number, detail?: string } | null)[] = [...Array.from({ length: firstDow }, () => null), ...days]
  const weeks = Math.ceil(cells.length / 7)
  const dayNames = ["Sen", "", "Rab", "", "Jum", "", "Min"]
  const fmt = (d: Date) => d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })
  const monthLabels = Array.from({ length: weeks }, (_, w) => {
    const cell = cells.slice(w * 7, w * 7 + 7).find((c) => c)
    if (!cell) return ""
    const prev = w > 0 ? cells.slice((w - 1) * 7, (w - 1) * 7 + 7).find((c) => c) : null
    return !prev || prev.date.getMonth() !== cell.date.getMonth() ? cell.date.toLocaleDateString("id-ID", { month: "short" }) : ""
  })

  return (
    <div className="w-full">
      <div className="scroll-thin overflow-x-auto pb-1">
        <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `26px repeat(${weeks}, 17px)` }}>
          <span />
          {monthLabels.map((m, i) => (
            <span key={i} className="h-4 text-[10px] font-semibold text-ink-3">
              {m}
            </span>
          ))}
          {Array.from({ length: 7 }, (_, row) => (
            <div key={row} className="contents">
              <span className="flex items-center text-[10px] text-ink-3">{dayNames[row]}</span>
              {Array.from({ length: weeks }, (_, w) => {
                const c = cells[w * 7 + row]
                if (!c) return <span key={w} className="h-[17px] w-[17px]" />
                const lv = level(c.value)
                return (
                  <button
                    key={w}
                    type="button"
                    onMouseEnter={() => setHover(c)}
                    onFocus={() => setHover(c)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => setHover(c)}
                    aria-label={`${fmt(c.date)}, ${c.value} ${unit}`}
                    className="h-[17px] w-[17px] rounded-[4px] transition hover:ring-2 hover:ring-brand-400 focus:ring-2 focus:ring-brand-400 focus:outline-none"
                    style={{ background: t.seq[lv] }}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="min-h-5 text-xs text-ink-2">
          {hover ? (
            <>
              <b className="text-ink">{fmt(hover.date)}</b>
              <span className="mx-1.5 text-ink-3">|</span>
              {hover.value} {unit}
              {hover.detail ? <span className="text-ink-3"> ({hover.detail})</span> : null}
            </>
          ) : (
            <span className="text-ink-3">Arahkan atau ketuk kotak untuk melihat detail harian</span>
          )}
        </p>
        <div className="flex items-center gap-1.5 text-[10.5px] text-ink-3">
          Sedikit
          {t.seq.map((c, i) => (
            <span key={i} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />
          ))}
          Banyak
        </div>
      </div>
    </div>
  )
}

/* Sparkline untuk kartu statistik */

export function Sparkline({ values, color, height = 44 }: { values: number[], color?: string, height?: number }) {
  const t = useChartTheme()
  const c = color ?? t.series[0]
  const data = values.map((v, i) => ({ i, v }))
  const id = `spark-${values.join("-")}-${c.replace("#", "")}`
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 2, bottom: 2, left: 2 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={c} stopOpacity={0.25} />
              <stop offset="1" stopColor={c} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={c} strokeWidth={2} fill={`url(#${id})`} dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
