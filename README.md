# MediApi

Plataforma web para reservar y gestionar citas médicas. Tiene una API REST en Spring Boot y una aplicación web en React, las dos en un solo repositorio (monorepo).

## Estructura

| Carpeta | Qué contiene | Se abre con |
|---|---|---|
| [`backend/`](backend/) | API REST: Spring Boot 4, Java 21, MySQL, Flyway, Spring Security + JWT, Swagger | IntelliJ IDEA |
| [`frontend/`](frontend/) | Aplicación web: React 19, TypeScript, Vite, Tailwind CSS 4 | WebStorm |
| [`docs/`](docs/README.md) | Decisiones de arquitectura, problemas resueltos e ideas | — |

```mermaid
flowchart LR
    U([Usuario]) --> F["frontend<br/>React + Vite<br/>:5173"]
    F -- "HTTP + JWT" --> B["backend<br/>Spring Boot<br/>:8080"]
    B -- "JPA + Flyway" --> D[("MySQL<br/>vollmed_api")]
```

## Requisitos

- Java 21 (Eclipse Temurin)
- Node.js 24 y npm
- MySQL 8 con una base de datos `vollmed_api` y un usuario solo para MediApi (abajo se explica cómo crearlo)

## Cómo levantarlo en local

### 1. Backend: abrir `backend/` en IntelliJ IDEA

El backend no entra a MySQL como `root`, que puede tocar todas tus bases, sino con un usuario que solo tiene permisos sobre `vollmed_api`. Créalo una vez, conectado como `root` (por ejemplo, con MySQL Workbench), con tu propia contraseña en lugar de `cambia-esta-contrasenia`:

```sql
CREATE USER 'vollmed_app'@'localhost' IDENTIFIED BY 'cambia-esta-contrasenia';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
    ON vollmed_api.* TO 'vollmed_app'@'localhost';
```

Los permisos para crear y cambiar tablas son para Flyway, que aplica las migraciones al arrancar.

Copia `backend/.env.example` como `backend/.env` y completa los valores, sin comillas ni tildes (el archivo explica el formato). El backend lee ese archivo al arrancar, así que no hace falta configurar nada en IntelliJ. Git ignora `.env`, así que tus valores no se suben.

| Variable | Para qué |
|---|---|
| `DB_USERNAME` | Usuario de MySQL del backend: `vollmed_app` |
| `DB_PASSWORD` | Contraseña de ese usuario |
| `DB_URL` | Opcional: la URL de la base, si no es `jdbc:mysql://localhost/vollmed_api` |
| `JWT_SECRET` | Secreto para firmar los tokens JWT: una cadena larga y aleatoria |
| `ADMIN_EMAIL` | Correo del administrador inicial |
| `ADMIN_PASSWORD` | Contraseña del administrador inicial, de al menos 8 caracteres |

Si no existe ningún administrador, el backend lo crea al arrancar con `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Después esas dos variables ya no hacen falta. Más detalles en el [ADR 0002](docs/adr/0002-admin-inicial-por-variables-de-entorno.md).

También puedes definirlas como variables de entorno, en Windows o en IntelliJ (*Run → Edit Configurations → Environment variables*). Si una variable está en los dos sitios, gana la variable de entorno. Más detalles en el [ADR 0003](docs/adr/0003-credenciales-locales-en-env.md).

```bash
cd backend
./mvnw spring-boot:run
```

En PowerShell usa `.\mvnw spring-boot:run`. Al arrancar, Flyway crea las tablas. Sin `SPRING_PROFILES_ACTIVE`, el backend usa el perfil `dev`, el de tu PC: tu base local, cada consulta SQL en la consola y la documentación interactiva de la API (Swagger) en <http://localhost:8080/swagger-ui.html>. Más detalles en el [ADR 0009](docs/adr/0009-perfiles-dev-y-prod.md).

### 2. Frontend: abrir `frontend/` en WebStorm

Copia `frontend/.env.example` como `frontend/.env` y completa:

| Variable | Valor en local |
|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080` |

```bash
cd frontend
npm ci
npm run dev
```

La aplicación queda en <http://localhost:5173>. Con el perfil `dev`, el backend solo acepta peticiones del navegador (CORS) desde ese origen.

## En un servidor

MediApi todavía no está desplegado. Cuando lo esté, el backend arrancará con el perfil `prod`: sin Swagger, sin el SQL en la consola y con estas variables de entorno.

| Variable | Para qué |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod`. Sin ella, el backend arranca como en tu PC, con el perfil `dev` |
| `DB_URL` | La URL de la base, por ejemplo `jdbc:mysql://servidor-de-bd/vollmed_api` |
| `DB_USERNAME` y `DB_PASSWORD` | El usuario de MySQL de MediApi y su contraseña |
| `CORS_ORIGENES` | Las direcciones del frontend que pueden llamar a la API, separadas por comas |
| `JWT_SECRET` | Como en local, pero otro distinto |
| `ADMIN_EMAIL` y `ADMIN_PASSWORD` | Solo para crear el administrador inicial |

Sin `DB_URL` o sin `CORS_ORIGENES`, el backend no arranca. Más detalles en el [ADR 0009](docs/adr/0009-perfiles-dev-y-prod.md).

El servidor que entregue el frontend tiene que enviar la cabecera `Content-Security-Policy` con `script-src 'self'`, para que el navegador solo ejecute los scripts del propio sitio. Es la defensa fuerte contra un XSS, que podría leer el token de la sesión en `sessionStorage`. Más detalles en el [ADR 0010](docs/adr/0010-el-token-sigue-en-sessionstorage.md).

## Flujo de trabajo con git

- `main` siempre debe compilar y funcionar.
- Cada cambio va en su propia rama y entra a `main` con un Pull Request. Prefijos de rama: `feature/`, `fix/`, `refactor/`, `test/`, `docs/`, `chore/`.
- Los mensajes de commit siguen [Conventional Commits](https://www.conventionalcommits.org/es/) en español: `feat: ...`, `fix: ...`, `refactor: ...`, `test: ...`, `docs: ...`, `chore: ...`.

## Documentación

Las decisiones, los problemas que aparecieron con su solución y las ideas pendientes están en [`docs/`](docs/README.md).
