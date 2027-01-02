import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // TODO: placeholder port, until Member 1 sets up the Express server.
    proxy: { '/api': 'http://localhost:3000' },
    // `npm run dev:sample` builds its reports with the server's own rules.
    fs: { allow: ['.', '../server/src/reports', '../server/src/config/reports.js'] },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
});
