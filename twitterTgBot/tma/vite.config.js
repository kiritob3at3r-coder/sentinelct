import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/tgbot/tma/',
  build: {
    outDir: 'dist',
  },
  server: {
    proxy: {
      '/tgbot/api': 'http://localhost:3300',
    },
  },
});
