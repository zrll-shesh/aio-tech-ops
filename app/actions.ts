"use server"

import { createHash, timingSafeEqual } from "node:crypto"

/**
 * Password tim untuk Mode Demo diperiksa di server, jadi tidak pernah dikirim ke browser.
 * Bawaannya hash SHA-256 dari password tim. Untuk menggantinya, isi environment variable
 * TEAM_PASSWORD di Vercel lalu Redeploy.
 */
const DEFAULT_PASSWORD_HASH = "b438dcd26a0279d7b4a16fe455769115fcd3454962ff4c34c909fd18267ab77f"

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest()
}

export async function verifyTeamPassword(password: string): Promise<boolean> {
  const expected = process.env.TEAM_PASSWORD ? sha256(process.env.TEAM_PASSWORD) : Buffer.from(DEFAULT_PASSWORD_HASH, "hex")
  const ok = timingSafeEqual(sha256(typeof password === "string" ? password : ""), expected)
  if (!ok) await new Promise((resolve) => setTimeout(resolve, 700))
  return ok
}
