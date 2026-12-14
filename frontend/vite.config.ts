/// <reference types="vitest/config" />
// La línea de arriba le dice a TypeScript que esta configuración también tiene la parte de Vitest (test, abajo).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  // Tailwind 4 va como plugin de Vite: lee src/index.css y genera las clases que usa el código. Antes iba por PostCSS
  // (postcss.config.js), con autoprefixer para los prefijos de cada navegador, que ahora pone Tailwind.
  plugins: [react(), tailwindcss()],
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
    // Las pruebas corren con la hora de Lima, como la clínica, en tu PC y en el CI, que usa la hora UTC. Así, una fecha
    // leída en UTC por error, que en Lima ya es otro día desde las 7 de la noche, falla también en el CI.
    env: { TZ: 'America/Lima' },
  },
});