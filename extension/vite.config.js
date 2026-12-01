import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Bundles popup + service worker so they can import ../core. Output: dist-extension/ (load unpacked).
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  envDir: resolve(import.meta.dirname, '..'), // read VITE_BASE_URL from the project .env
  publicDir: resolve(import.meta.dirname, 'public'),
  build: {
    outDir: resolve(import.meta.dirname, '../dist-extension'),
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      input: { popup: resolve(import.meta.dirname, 'popup.html'), background: resolve(import.meta.dirname, 'background.js') },
      output: { entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js', assetFileNames: 'assets/[name]-[hash][extname]' },
    },
  },
});
