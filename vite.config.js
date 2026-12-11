import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // Pre-bundle libraries used by lazily loaded pages up front, so opening a page for the first time
    // doesn't trigger a re-optimisation that leaves already-open tabs with "Outdated Optimize Dep" errors.
    include: [
      'recharts',
      'framer-motion',
      'date-fns',
      'lucide-react',
      'react-router-dom',
      'firebase/app',
      'firebase/auth',
      'firebase/firestore',
      'firebase/analytics',
    ],
  },
})
