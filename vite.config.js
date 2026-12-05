import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Local dev: proxy /api to a locally running backend (default port 3001).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': process.env.VITE_DEV_API || 'http://localhost:3001' } },
});
