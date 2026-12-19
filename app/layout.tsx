import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import "./globals.css"
import { Providers } from "@/components/Providers"
import { themeInitScript } from "@/lib/theme"

export const metadata: Metadata = {
  title: {
    default: "AIO Tech Operations Hub",
    template: "%s | AIO Tech Ops",
  },
  description:
    "Pusat kerja tim operasional AIO Tech untuk notulensi, penjadwalan, tugas, inventaris, dan pemantauan unit AIO PestGuard di lapangan.",
  applicationName: "AIO Tech Ops",
  appleWebApp: { capable: true, title: "AIO Ops", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7f3" },
    { media: "(prefers-color-scheme: dark)", color: "#08110c" },
  ],
  viewportFit: "cover",
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
