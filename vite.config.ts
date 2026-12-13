import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relatif : fonctionne sur GitHub Pages quel que soit le nom du dépôt.
const BUILD = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
export default defineConfig({
  define: { __BUILD__: JSON.stringify(BUILD) },
  base: './',
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
});
