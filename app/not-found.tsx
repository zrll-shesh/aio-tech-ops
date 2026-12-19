import Link from "next/link"
import { LogoMark } from "@/components/brand/Logo"

export default function NotFound() {
  return (
    <div className="app-mesh flex min-h-screen flex-col items-center justify-center bg-app px-6 text-center">
      <LogoMark className="h-14" />
      <p className="mt-8 text-7xl font-extrabold tracking-tight text-brand-700 dark:text-brand-300">404</p>
      <h1 className="mt-3 text-xl font-bold text-ink">Halaman tidak ditemukan</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-2">
        Tautan yang kamu buka mungkin sudah dipindah atau tidak pernah ada.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-flex h-11 items-center rounded-2xl bg-brand-700 px-6 text-sm font-semibold text-white transition hover:bg-brand-600"
      >
        Kembali ke Dashboard
      </Link>
    </div>
  )
}
