// Menyalin worker MapLibre ke folder public agar peta 3D bisa memuatnya dari /maplibre
import { copyFileSync, mkdirSync, existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const src = join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs")
const outDir = join(root, "public", "maplibre")
if (existsSync(src)) {
  mkdirSync(outDir, { recursive: true })
  copyFileSync(src, join(outDir, "maplibre-gl-worker.mjs"))
  console.log("maplibre worker siap di public/maplibre")
} else {
  console.warn("maplibre-gl belum terpasang, worker tidak disalin")
}
