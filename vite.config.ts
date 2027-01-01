import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Alles landet in einer einzigen index.html: Doppelklick genügt, kein Server, keine Installation.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: { target: 'es2022', assetsInlineLimit: 1_000_000, chunkSizeWarningLimit: 2000 },
});
