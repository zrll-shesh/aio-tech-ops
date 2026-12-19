"use client"

import { useEffect, type ReactNode } from "react"
import { Toaster } from "sonner"
import { ThemeProvider, useTheme } from "@/lib/theme"
import { AuthProvider } from "@/lib/auth"
import { ConfirmProvider } from "@/components/ui/overlay"
import { IntroSplash } from "@/components/brand/IntroSplash"
import { getLang, startTranslation } from "@/lib/i18n"

function TranslationAgent() {
  useEffect(() => {
    if (getLang() !== "en") return
    const t = window.setTimeout(() => {
      startTranslation().catch(() => {
        document.documentElement.dataset.i18n = "ready"
      })
    }, 0)
    return () => window.clearTimeout(t)
  }, [])
  return null
}

function ThemedToaster() {
  const { resolved } = useTheme()
  return (
    <Toaster
      theme={resolved}
      position="bottom-right"
      richColors
      closeButton
      mobileOffset={{ bottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      toastOptions={{ style: { borderRadius: "16px", fontFamily: "var(--font-sans)" } }}
    />
  )
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ConfirmProvider>
          {children}
          <IntroSplash />
          <ThemedToaster />
          <TranslationAgent />
        </ConfirmProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
