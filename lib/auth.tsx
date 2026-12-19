"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import type { Session } from "@supabase/supabase-js"
import type { Profile } from "./types"
import { TEAM_EMAIL, getSupabase, isSupabaseConfigured } from "./supabase"
import { friendlyError, getRows, getTableError, insertRow, loadTable, setActor, useTable } from "./store"
import { matchMember, titleCase } from "./names"
import { verifyTeamPassword } from "@/app/actions"

const MEMBER_KEY = "aio-ops-v2:member"

interface AuthContextValue {
  mode: "demo" | "supabase"
  ready: boolean
  user: Profile | null
  canEdit: boolean
  isAdmin: boolean
  signIn: (name: string, password: string) => Promise<Profile>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider")
  return ctx
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return isSupabaseConfigured ? <SupabaseAuth>{children}</SupabaseAuth> : <DemoAuth>{children}</DemoAuth>
}

function withRoles(base: Omit<AuthContextValue, "canEdit" | "isAdmin">): AuthContextValue {
  const role = base.user?.role
  return { ...base, canEdit: role === "admin" || role === "operasional", isAdmin: role === "admin" }
}

function useStoredMember() {
  const [memberId, setMemberId] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    let stored: string | null = null
    try {
      stored = window.localStorage.getItem(MEMBER_KEY)
    } catch {
      stored = null
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMemberId(stored)
    setHydrated(true)
  }, [])
  const remember = useCallback((id: string | null) => {
    try {
      if (id) window.localStorage.setItem(MEMBER_KEY, id)
      else window.localStorage.removeItem(MEMBER_KEY)
    } catch {
      // abaikan jika penyimpanan diblokir
    }
    setMemberId(id)
  }, [])
  return { memberId, hydrated, remember }
}

function resolveMember(name: string, profiles: Profile[]): Profile {
  const result = matchMember(name, profiles)
  if (result.status === "found") return result.profile
  if (result.status === "ambiguous") {
    throw new Error(`Ada ${result.candidates.length} anggota yang cocok dengan nama itu. Ketik nama lengkap atau nama panggilanmu.`)
  }
  throw new Error("Nama belum terdaftar. Minta admin menambahkan namamu di menu Anggota Tim.")
}

function DemoAuth({ children }: { children: ReactNode }) {
  const { rows: profiles, loading } = useTable("profiles")
  const { memberId, hydrated, remember } = useStoredMember()
  const user = useMemo(() => profiles.find((p) => p.id === memberId) ?? null, [profiles, memberId])

  useEffect(() => {
    setActor(user?.id ?? null)
  }, [user])

  const signIn = useCallback(
    async (name: string, password: string) => {
      if (!name.trim()) throw new Error("Isi nama lengkap atau nama panggilanmu")
      if (!password) throw new Error("Isi password tim")
      const ok = await verifyTeamPassword(password)
      if (!ok) throw new Error("Password salah")
      await loadTable("profiles")
      const profile = resolveMember(name, getRows("profiles"))
      remember(profile.id)
      return profile
    },
    [remember],
  )

  const signOut = useCallback(async () => {
    remember(null)
  }, [remember])

  const value = withRoles({ mode: "demo", ready: hydrated && !loading, user, signIn, signOut })
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function SupabaseAuth({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionReady, setSessionReady] = useState(false)
  const { memberId, hydrated, remember } = useStoredMember()
  const { rows: profiles, loading } = useTable("profiles", !!session)

  useEffect(() => {
    const sb = getSupabase()
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionReady(true)
    })
    const { data } = sb.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setSessionReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const user = useMemo(() => (session ? (profiles.find((p) => p.id === memberId) ?? null) : null), [session, profiles, memberId])

  useEffect(() => {
    setActor(user?.id ?? null)
  }, [user])

  const signIn = useCallback(
    async (name: string, password: string) => {
      if (!name.trim()) throw new Error("Isi nama lengkap atau nama panggilanmu")
      if (!password) throw new Error("Isi password tim")
      const sb = getSupabase()
      const { error } = await sb.auth.signInWithPassword({ email: TEAM_EMAIL, password })
      if (error) {
        if (/invalid login/i.test(error.message)) throw new Error("Password salah")
        if (/email not confirmed/i.test(error.message))
          throw new Error("Akun tim belum dikonfirmasi. Centang Auto Confirm saat membuat akun tim di Supabase.")
        throw new Error(friendlyError(error))
      }
      await loadTable("profiles", true)
      const loadError = getTableError("profiles")
      if (loadError) {
        await sb.auth.signOut()
        throw new Error(loadError)
      }
      const rows = getRows("profiles")
      let profile: Profile
      if (rows.length === 0) {
        const full = titleCase(name)
        profile = await insertRow(
          "profiles",
          { full_name: full, nickname: full.split(" ")[0], email: "", role: "admin", position: "", division: "Operasional", phone: "" },
          { silent: true },
        )
      } else {
        try {
          profile = resolveMember(name, rows)
        } catch (e) {
          await sb.auth.signOut()
          throw e
        }
      }
      remember(profile.id)
      return profile
    },
    [remember],
  )

  const signOut = useCallback(async () => {
    remember(null)
    await getSupabase().auth.signOut()
    window.location.replace(`${window.location.origin}/login`)
  }, [remember])

  const ready = sessionReady && hydrated && (!session || !loading)
  const value = withRoles({ mode: "supabase", ready, user, signIn, signOut })
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
