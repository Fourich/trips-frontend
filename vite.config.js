import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const { TRIPS_API_TARGET } = loadEnv(mode, process.cwd(), 'TRIPS_')
  const target = TRIPS_API_TARGET || 'http://127.0.0.1:8080'
  const proxy = { '/api': { target, changeOrigin: true } }

  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  }
})
