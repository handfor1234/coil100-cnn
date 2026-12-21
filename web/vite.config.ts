import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Python API (api/main.py) runs on port 8766; the dev and preview servers forward /api to it.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5181, host: '127.0.0.1', strictPort: true, proxy: { '/api': 'http://127.0.0.1:8766' } },
  preview: { proxy: { '/api': 'http://127.0.0.1:8766' } },
})
