import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** Menjalankan backend yang sama dengan versi online di server Vite. */
const api = {
  name: 'laras-api',
  configureServer: pasang,
  configurePreviewServer: pasang,
}
async function pasang(server) {
  for (const [k, v] of Object.entries(loadEnv('', process.cwd(), ['DATABASE_', 'LARAS_']))) process.env[k] ??= v
  const { handle } = await import('./server/app.js')
  server.middlewares.use((req, res, next) => (req.url.startsWith('/api/') ? handle(req, res) : next()))
}

// Vite menolak nama host yang tidak dikenal. Ini mengizinkan alamat Cloudflare Tunnel untuk hasil build.
export default defineConfig({ base: './', plugins: [react(), api], preview: { allowedHosts: ['.trycloudflare.com'] } })
