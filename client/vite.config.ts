import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Lets the dev site open through an ngrok link, for testing PayHere.
    allowedHosts: ['.ngrok-free.dev'],
    // In development the Express API (server/, port 5000) answers /api, so the
    // browser calls the same origin and cookies work once sign-in exists.
    proxy: {
      '/api': 'http://localhost:5000',
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
})
