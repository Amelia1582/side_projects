import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' 讓網站放在任何路徑底下都能執行（GitHub Pages 的網址會多一層 repo 名稱）
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 900 },
})
