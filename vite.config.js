import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { TRIPS_API_PATH } from './src/api/trips.js'
import { SIMULATION_API_PATH } from './src/api/simulations.js'

export default defineConfig(({ mode }) => {
  const { TRIPS_API_TARGET, TRIPS_PROVIDER_TARGET } = loadEnv(mode, process.cwd(), 'TRIPS_')
  const proxy = {
    [SIMULATION_API_PATH + '/']: { target: TRIPS_PROVIDER_TARGET || 'http://127.0.0.1:8081', changeOrigin: true },
    [TRIPS_API_PATH + '/']: { target: TRIPS_API_TARGET || 'http://127.0.0.1:8080', changeOrigin: true },
  }

  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  }
})
