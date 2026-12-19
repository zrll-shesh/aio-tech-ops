"use client"

import { useEffect, useState, type FormEvent } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { ArrowRight, Camera, CircleAlert, Eye, EyeOff, LockKeyhole, Sun, UserRound, Zap } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { LogoMark } from "@/components/brand/Logo"
import { Badge, Button } from "@/components/ui/primitives"
import sawah from "@/assets/sawah.jpg"
import terasering from "@/assets/sawah-terasering.jpg"
import karst from "@/assets/sawah-karst.jpg"
import device from "@/assets/pestguard-device.png"
import { LangToggle } from "@/components/ui/LangToggle"

const SLIDES = [sawah, terasering, karst]

const CHIPS = [
  { icon: Sun, label: "Tenaga surya mandiri", pos: "top-[2%] left-[62%]", delay: 0.9 },
  { icon: Zap, label: "Lampu UV penarik serangga", pos: "top-[40%] left-[52%]", delay: 1.05 },
  { icon: Camera, label: "Kamera AI penghitung hama", pos: "bottom-[14%] left-[48%]", delay: 1.2 },
]

export default function LoginPage() {
  const { ready, user, mode, signIn } = useAuth()
  const router = useRouter()
  const [name, setName] = useState("")
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [slide, setSlide] = useState(0)

  useEffect(() => {
    const t = window.setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 8000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    if (ready && user && !busy) router.replace("/dashboard")
  }, [ready, user, busy, router])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const profile = await signIn(name, password)
      toast.success(`Selamat datang, ${profile.nickname || profile.full_name.split(" ")[0]}`)
      router.replace("/dashboard")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk")
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-brand-950 text-white">
      <AnimatePresence>
        <motion.div
          key={slide}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 1.6, ease: "easeInOut" }, scale: { duration: 9, ease: "linear" } }}
        >
          <Image src={SLIDES[slide]} alt="" fill priority={slide === 0} placeholder="blur" sizes="100vw" className="object-cover" />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-r from-brand-950 via-brand-950/80 to-brand-950/35" />
      <div className="absolute inset-0 bg-gradient-to-t from-brand-950/90 via-transparent to-brand-950/40" />
      <div className="pointer-events-none absolute -top-40 -left-32 h-[28rem] w-[28rem] rounded-full bg-brand-500/25 blur-3xl" />
      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        <LangToggle variant="glass" />
      </div>

      <div className="relative z-10 mx-auto grid grid-cols-1 min-h-screen w-full max-w-7xl items-center gap-10 px-5 py-10 sm:px-10 lg:grid-cols-[1.45fr_1fr] lg:gap-6">
        <section className="hidden lg:block">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur">
              <LogoMark variant="light" className="h-8" />
            </div>
            <div className="leading-none">
              <p className="text-xl font-extrabold tracking-tight">AIO Tech</p>
              <p className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-leaf-300/80 uppercase">Operations Hub</p>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-8">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}>
              <h1 className="text-[34px] leading-[1.12] font-extrabold tracking-tight xl:text-[40px]">
                Pusat kendali operasional{" "}
                <span className="bg-gradient-to-r from-leaf-300 to-earth-200 bg-clip-text text-transparent">AIO PestGuard</span>
              </h1>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/70">
                Rapat, jadwal, tugas, inventaris, dan kondisi setiap perangkap di lahan mitra tersusun rapi dalam satu ruang kerja tim.
              </p>
              <div className="mt-8 flex items-center gap-3">
                <div className="h-0.5 w-10 rounded-full bg-leaf-300" />
                <p className="text-sm font-semibold text-leaf-200/90">Innovating for a Smarter Agriculture</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="relative mr-28 h-[min(56vh,460px)] w-[min(28vh,230px)] xl:mr-36"
            >
              <div className="absolute inset-x-0 bottom-0 mx-auto h-10 w-48 rounded-[50%] bg-black/50 blur-xl" />
              <div className="absolute top-[22%] left-[8%] h-28 w-28 rounded-full bg-violet-400/40 blur-3xl" />
              <div className="absolute inset-0 rounded-full bg-leaf-300/10 blur-3xl" />
              <motion.div
                className="relative h-full w-full"
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              >
                <Image
                  src={device}
                  alt="Unit perangkap hama AIO PestGuard bertenaga surya"
                  fill
                  priority
                  sizes="260px"
                  className="object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.45)]"
                />
              </motion.div>
              {CHIPS.map((c) => (
                <motion.div
                  key={c.label}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: c.delay, duration: 0.5 }}
                  className={`absolute ${c.pos} flex items-center gap-2 rounded-full border border-white/15 bg-brand-950/60 py-1.5 pr-3.5 pl-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg backdrop-blur-md`}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-leaf-300/20 text-leaf-200">
                    <c.icon className="h-3.5 w-3.5" />
                  </span>
                  {c.label}
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        <section className="flex justify-center lg:justify-end">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="w-full max-w-[420px]"
          >
            <div className="relative mb-6 flex items-end justify-between gap-3 lg:hidden">
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur">
                    <LogoMark variant="light" className="h-8" />
                  </div>
                  <div className="leading-none">
                    <p className="text-xl font-extrabold tracking-tight">AIO Tech</p>
                    <p className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-leaf-300/80 uppercase">Operations Hub</p>
                  </div>
                </div>
                <p className="mt-4 max-w-[13rem] text-lg leading-snug font-bold">
                  Pusat kendali operasional <span className="text-leaf-300">AIO PestGuard</span>
                </p>
              </div>
              <motion.div
                className="relative -mb-8 h-44 w-24 shrink-0"
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              >
                <div className="absolute top-[25%] left-0 h-16 w-16 rounded-full bg-violet-400/40 blur-2xl" />
                <Image
                  src={device}
                  alt="Unit AIO PestGuard"
                  fill
                  priority
                  sizes="96px"
                  className="object-contain drop-shadow-[0_16px_20px_rgba(0,0,0,0.45)]"
                />
              </motion.div>
            </div>

            <div className="rounded-[28px] border border-white/40 bg-white/90 p-7 text-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:p-9 dark:border-white/10 dark:bg-[#0f1a14]/85">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">Masuk</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-2">Pakai nama lengkap atau nama panggilanmu, lalu password tim.</p>
                </div>
                {mode === "demo" ? (
                  <Badge tone="amber" dot className="mt-1">
                    Demo
                  </Badge>
                ) : null}
              </div>

              <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-ink-2">Nama</span>
                  <span className="relative block">
                    <UserRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-3" />
                    <input
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value)
                        setError(null)
                      }}
                      placeholder="Nama lengkap atau panggilan"
                      autoComplete="username"
                      autoCapitalize="words"
                      spellCheck={false}
                      autoFocus
                      className="h-12 w-full rounded-2xl border border-line bg-surface pr-4 pl-10 text-[15px] text-ink transition placeholder:text-ink-3 focus:border-brand-400 focus:ring-4 focus:ring-brand-400/15 focus:outline-none"
                    />
                  </span>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-ink-2">Password</span>
                  <span className="relative block">
                    <LockKeyhole className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-3" />
                    <input
                      type={show ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        setError(null)
                      }}
                      placeholder="Password tim"
                      autoComplete="current-password"
                      className="h-12 w-full rounded-2xl border border-line bg-surface pr-12 pl-10 text-[15px] text-ink transition placeholder:text-ink-3 focus:border-brand-400 focus:ring-4 focus:ring-brand-400/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShow((v) => !v)}
                      aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
                      className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-3 transition hover:bg-surface-2 hover:text-ink"
                    >
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </span>
                </label>

                <AnimatePresence>
                  {error ? (
                    <motion.p
                      role="alert"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex items-start gap-2 overflow-hidden rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] leading-snug font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-200"
                    >
                      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      {error}
                    </motion.p>
                  ) : null}
                </AnimatePresence>

                <Button type="submit" size="lg" className="mt-2 h-12 w-full rounded-2xl text-[15px]" loading={busy} disabled={!ready}>
                  Masuk
                  {!busy ? <ArrowRight className="h-4 w-4" /> : null}
                </Button>
              </form>

              <p className="mt-6 text-center text-xs leading-relaxed text-ink-3">
                Lupa password atau namamu belum terdaftar? Hubungi admin tim AIO Tech.
              </p>
            </div>

            <p className="mt-6 text-center text-xs text-white/50">
              AIO Tech {new Date().getFullYear()}. Innovating for a Smarter Agriculture.
            </p>
          </motion.div>
        </section>
      </div>
    </div>
  )
}
