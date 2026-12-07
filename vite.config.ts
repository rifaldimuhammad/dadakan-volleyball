import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Penanda versi: dibandingkan aplikasi dengan /version.json untuk memunculkan tombol "Ada update". */
const BUILD_ID = Date.now().toString(36)
const version = (): Plugin => ({
  name: 'dvt-version',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID }) }) },
})

export default defineConfig({ plugins: [react(), version()], define: { __BUILD_ID__: JSON.stringify(BUILD_ID) } })
