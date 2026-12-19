import { createClient, type SupabaseClient } from "@supabase/supabase-js"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""

export const isSupabaseConfigured = url.startsWith("https://") && key.length > 20

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase belum dikonfigurasi")
  }
  if (!client) {
    client = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  }
  return client
}

export const supabaseUrl = url

/** Akun bersama tim di Supabase. Semua anggota masuk lewat akun ini, lalu dikenali dari namanya. */
export const TEAM_EMAIL = (process.env.NEXT_PUBLIC_TEAM_EMAIL ?? "").trim() || "tim@aiotech.id"
