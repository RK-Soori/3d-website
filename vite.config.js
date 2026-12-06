import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages sets VITE_BASE=/3d-website/ in the deploy workflow.
  // Local dev and plain builds keep a relative base so dist/ is portable.
  base: process.env.VITE_BASE || './',
  server: { host: true, port: 5173 },
  build: { chunkSizeWarningLimit: 900 },
});
