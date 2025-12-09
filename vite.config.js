import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // 注意：下面這行 trip-planner 必須跟你在 GitHub 上取的專案名稱一模一樣！
  // 前後都要有斜線 /
  base: '/trip-planner/', 
})