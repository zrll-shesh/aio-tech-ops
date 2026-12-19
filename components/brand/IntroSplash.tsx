"use client"

import { useCallback, useEffect, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { LOGO_ACCENT_PATH, LOGO_FRAME_PATH, LOGO_VIEWBOX } from "./logo-paths"

const SEEN_KEY = "aio-intro-seen"
const DURATION = 4200

const STEPS = [
  "Menyiapkan ruang kerja operasional",
  "Menyinkronkan jadwal dan tugas tim",
  "Memeriksa unit perangkap di lapangan",
  "Siap digunakan",
]

const FIREFLIES = Array.from({ length: 28 }, (_, i) => {
  const r = (n: number) => {
    const x = Math.sin(i * 9301 + n * 49297) * 233280
    return x - Math.floor(x)
  }
  return {
    left: `${Math.round(r(1) * 100)}%`,
    top: `${Math.round(r(2) * 100)}%`,
    size: 2 + Math.round(r(3) * 4),
    delay: r(4) * 2.5,
    duration: 4 + r(5) * 5,
    drift: 20 + r(6) * 50,
  }
})

const WORD = "AIO Tech".split("")

export function IntroSplash() {
  const [show, setShow] = useState(true)
  const [step, setStep] = useState(0)
  const [cycle, setCycle] = useState(0)
  const reduce = useReducedMotion()

  const finish = useCallback(() => {
    try {
      window.sessionStorage.setItem(SEEN_KEY, "1")
    } catch {
      // abaikan jika sessionStorage diblokir
    }
    document.documentElement.dataset.intro = "done"
    setShow(false)
  }, [])

  useEffect(() => {
    let seen = false
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY) === "1"
    } catch {
      seen = false
    }
    if (seen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShow(false)
      document.documentElement.dataset.intro = "done"
    }
    const replay = () => {
      document.documentElement.dataset.intro = "play"
      setStep(0)
      setCycle((c) => c + 1)
      setShow(true)
    }
    window.addEventListener("aio:replay-intro", replay)
    return () => window.removeEventListener("aio:replay-intro", replay)
  }, [])

  useEffect(() => {
    if (!show) return
    const total = reduce ? 900 : DURATION
    const stepTimers = STEPS.map((_, i) => window.setTimeout(() => setStep(i), (total / STEPS.length) * i))
    const done = window.setTimeout(finish, total)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") finish()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      stepTimers.forEach((t) => window.clearTimeout(t))
      window.clearTimeout(done)
      window.removeEventListener("keydown", onKey)
    }
  }, [show, reduce, finish, cycle])

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          key={`intro-${cycle}`}
          className="intro-gate fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-brand-950 text-white"
          initial={{ clipPath: "circle(150% at 50% 50%)" }}
          exit={{ clipPath: "circle(0% at 50% 46%)", transition: { duration: 0.9, ease: [0.76, 0, 0.24, 1] } }}
        >
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_45%,rgb(47_132_86/0.45),transparent_70%)]" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(40%_35%_at_80%_90%,rgb(143_95_53/0.35),transparent_70%)]" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "linear-gradient(rgb(255 255 255) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255) 1px, transparent 1px)",
              backgroundSize: "56px 56px",
              maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
            }}
          />

          {FIREFLIES.map((f, i) => (
            <motion.span
              key={i}
              className="pointer-events-none absolute rounded-full bg-leaf-300"
              style={{ left: f.left, top: f.top, width: f.size, height: f.size, boxShadow: "0 0 12px 3px rgb(169 212 156 / 0.55)" }}
              initial={{ opacity: 0, y: 0 }}
              animate={{ opacity: [0, 0.9, 0], y: -f.drift }}
              transition={{ duration: f.duration, delay: f.delay, repeat: Infinity, ease: "easeInOut" }}
            />
          ))}

          <div className="relative flex flex-col items-center px-6">
            <div className="relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64">
              <motion.div
                className="absolute inset-0 rounded-full border border-leaf-300/25"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1, rotate: 360 }}
                transition={{
                  scale: { duration: 1.2, ease: "easeOut" },
                  opacity: { duration: 1.2 },
                  rotate: { duration: 30, repeat: Infinity, ease: "linear" },
                }}
                style={{ borderStyle: "dashed" }}
              />
              <motion.div
                className="absolute inset-6 rounded-full border border-earth-200/20"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1, rotate: -360 }}
                transition={{
                  scale: { duration: 1.4, ease: "easeOut", delay: 0.15 },
                  opacity: { duration: 1.4, delay: 0.15 },
                  rotate: { duration: 40, repeat: Infinity, ease: "linear" },
                }}
              />
              <motion.div
                className="absolute inset-0"
                initial={{ opacity: 0, rotate: 0 }}
                animate={{ opacity: 1, rotate: 360 }}
                transition={{ opacity: { delay: 0.8, duration: 0.6 }, rotate: { duration: 6, repeat: Infinity, ease: "linear" } }}
              >
                <span className="absolute top-0 left-1/2 -mt-1.5 -ml-1.5 h-3 w-3 rounded-full bg-leaf-300 shadow-[0_0_20px_6px_rgb(169_212_156/0.6)]" />
              </motion.div>
              <motion.div
                className="absolute inset-10 rounded-full bg-brand-500/30 blur-3xl"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: [0, 1, 0.6], scale: [0.5, 1.15, 1] }}
                transition={{ duration: 2.2, delay: 0.9, ease: "easeOut" }}
              />

              <svg viewBox={LOGO_VIEWBOX} className="relative h-28 w-auto overflow-visible sm:h-32" aria-label="AIO Tech">
                <motion.path
                  d={LOGO_FRAME_PATH}
                  fillRule="evenodd"
                  stroke="#f3eadb"
                  strokeWidth={6}
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, fill: "rgba(243,234,219,0)" }}
                  animate={{ pathLength: 1, fill: "rgba(243,234,219,1)" }}
                  transition={{
                    pathLength: { duration: 1.6, ease: [0.65, 0, 0.35, 1] },
                    fill: { duration: 0.7, delay: 1.35 },
                  }}
                />
                <motion.path
                  d={LOGO_ACCENT_PATH}
                  fillRule="evenodd"
                  stroke="#a9d49c"
                  strokeWidth={6}
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, fill: "rgba(169,212,156,0)" }}
                  animate={{ pathLength: 1, fill: "rgba(169,212,156,1)" }}
                  transition={{
                    pathLength: { duration: 1.2, delay: 0.5, ease: [0.65, 0, 0.35, 1] },
                    fill: { duration: 0.7, delay: 1.55 },
                  }}
                />
              </svg>
            </div>

            <div className="mt-6 flex overflow-hidden text-4xl font-extrabold tracking-tight sm:text-5xl" aria-hidden>
              {WORD.map((ch, i) => (
                <motion.span
                  key={i}
                  className={ch === " " ? "w-3" : ""}
                  initial={{ y: "110%", opacity: 0, filter: "blur(8px)" }}
                  animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
                  transition={{ delay: 1.5 + i * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                >
                  {ch === " " ? "\u00a0" : ch}
                </motion.span>
              ))}
            </div>
            <motion.p
              className="mt-3 text-center text-sm font-medium tracking-wide text-leaf-200/80 sm:text-base"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 2.1, duration: 0.7 }}
            >
              Innovating for a Smarter Agriculture
            </motion.p>

            <motion.div className="mt-10 w-64" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-leaf-300 via-brand-300 to-earth-200"
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: (reduce ? 900 : DURATION) / 1000 - 0.3, ease: "easeInOut" }}
                />
              </div>
              <div className="relative mt-3 h-5 overflow-hidden text-center text-xs text-white/60">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={step}
                    className="absolute inset-x-0"
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -12, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {STEPS[step]}
                  </motion.span>
                </AnimatePresence>
              </div>
            </motion.div>
          </div>

          <button
            type="button"
            onClick={finish}
            className="absolute right-6 bottom-6 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/70 backdrop-blur transition hover:bg-white/10 hover:text-white"
          >
            Lewati
          </button>
          <p className="absolute bottom-6 left-6 hidden text-[11px] tracking-[0.2em] text-white/30 uppercase sm:block">
            AIO PestGuard Operations
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
