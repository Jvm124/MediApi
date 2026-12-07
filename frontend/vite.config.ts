import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // import.meta.dirname es la carpeta de este archivo. Antes decía __dirname, que es de CommonJS y no existe en
      // un módulo ES como este ("type": "module" en package.json): funcionaba solo porque Vite lo reemplaza al leerlo.
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
  },
});