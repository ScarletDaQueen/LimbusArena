import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relatif : fonctionne sur GitHub Pages quel que soit le nom du dépôt.
const BUILD = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
export default defineConfig({
  define: { __BUILD__: JSON.stringify(BUILD) },
  base: './',
  plugins: [react(), { name: 'emit-version', generateBundle() { (this as any).emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } }],
  // Bibliothèques à part : elles ne changent presque jamais, donc restent en cache entre deux mises à jour du jeu.
  build: { rollupOptions: { output: { manualChunks: (id: string) => id.includes('node_modules') ? (/supabase|realtime|postgrest|gotrue|storage-js|functions-js|phoenix|ws\b/.test(id) ? 'vendor-supabase' : 'vendor') : undefined } } },
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
});
