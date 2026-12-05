import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev-only proxy. In production (`npm run build` + `npm start`)
// Express serves both the frontend and /api on port 8080.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist' },
  server: { proxy: { '/api': 'http://127.0.0.1:8080', '/veritas': 'http://127.0.0.1:8080' } },
})
