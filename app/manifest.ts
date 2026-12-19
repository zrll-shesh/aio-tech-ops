import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "AIO Tech Operations Hub",
    short_name: "AIO Ops",
    description: "Pusat kerja tim operasional AIO Tech: notulensi, jadwal, tugas, inventaris, pengadaan, dan pemantauan unit PestGuard.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b1f14",
    theme_color: "#123d27",
    lang: "id",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Tugas", url: "/tugas", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Laporan lapangan baru", url: "/lapangan?baru=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Pengajuan pembelian", url: "/pengadaan?baru=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Jadwal", url: "/jadwal", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  }
}
