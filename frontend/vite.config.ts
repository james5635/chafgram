import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Dev-only reverse proxy: the BFF calls /_backend/... on its own origin, and
// Vite forwards those requests to Spring Boot. The backend host lives here.
const backendUrl = process.env.CHAFGRAM_API_URL ?? 'http://localhost:8080'

const backendProxy = {
  '/_backend': {
    target: backendUrl,
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/_backend/, ''),
  },
}

const config = defineConfig({
  server: { proxy: backendProxy },
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackStart({ router: { routeFileIgnorePattern: '\\.test\\.' } }),
    viteReact(),
  ],
})

export default config
