"use client"

import type { ReactNode } from "react"
import { Toaster } from "sonner"
import { ThemeProvider, useTheme } from "@/lib/theme"
import { AuthProvider } from "@/lib/auth"
import { ConfirmProvider } from "@/components/ui/overlay"
import { IntroSplash } from "@/components/brand/IntroSplash"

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
        </ConfirmProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
