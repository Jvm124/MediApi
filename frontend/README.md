# Frontend de MediApi 🏥

Sistema de gestión de citas médicas. Frontend desarrollado en React + TypeScript + Vite.
Aun no esta terminado
## 🚀 Tecnologías

- React 19
- TypeScript
- Vite
- Tailwind CSS 4 (pide Safari 16.4, Chrome 111 o Firefox 128, o más nuevos: ver el [ADR 0013](../docs/adr/0013-tailwind-4.md))
- React Router
- React Hook Form + Zod
- Axios
- Vitest + Testing Library (pruebas)

## 📦 Instalación

```bash
npm install
```

## ▶️ Ejecutar en desarrollo

```bash
npm run dev
```

## 🏗️ Build de producción

```bash
npm run build
```

## 🧪 Pruebas

```bash
npm test
```

Ejecuta una vez las pruebas de `src/**/*.test.ts` y `src/**/*.test.tsx` con Vitest y Testing Library, en un navegador
simulado (jsdom) y con el backend simulado. `npm run test:watch` las repite cada vez que guardas un archivo.

## ⚙️ Variables de entorno

Copia `.env.example` a `.env` y completa los valores:

```bash
VITE_API_BASE_URL=http://localhost:8080
```

## 🔗 Backend

API REST en Java + Spring Boot.