import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: [],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // `server-only` throws on import outside a React Server Component, which
      // is exactly what the jsdom test environment looks like. Point it at the
      // no-op build the react-server condition would pick, so server modules
      // (the Paystack client, payment grant/confirm) can be unit-tested.
      'server-only': path.resolve(__dirname, './node_modules/server-only/empty.js'),
    },
  },
})
