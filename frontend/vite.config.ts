/// <reference types="vitest/config" />
// La línea de arriba le dice a TypeScript que esta configuración también tiene la parte de Vitest (test, abajo).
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
  // Las pruebas del frontend (npm test), con Vitest. jsdom imita un navegador dentro de Node, y src/test/setup.ts
  // prepara cada archivo de pruebas.
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});