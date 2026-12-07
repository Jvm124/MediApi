# 0014 — MediApi entero con Docker, detrás de nginx

- **Fecha:** 2026-12-07
- **Estado:** aceptada

## Contexto

Para levantar MediApi había que instalar Java, Node y MySQL, crear el usuario `vollmed_app` y arrancar el backend y el frontend por separado (ver el [README](../../README.md)). Además, el [ADR 0010](0010-el-token-sigue-en-sessionstorage.md) pide que el servidor que entregue el frontend envíe la cabecera `Content-Security-Policy` con `script-src 'self'`, y todavía no había ninguno que lo hiciera.

En la misma PC puede haber otros contenedores y bases de datos de Docker, de otros proyectos, que no se deben tocar.

## Decisión

Un `docker-compose.yml` en la raíz del repositorio, con el nombre de proyecto `mediapi` y tres servicios:

| Servicio | Imagen | Qué hace |
|---|---|---|
| `mysql` | `mysql:8.4`, la misma de las pruebas con Testcontainers | La base `vollmed_api`, con el usuario `vollmed_app`. Los datos quedan en el volumen `mediapi_mysql-datos` |
| `backend` | `backend/Dockerfile`: compila con el Maven Wrapper y ejecuta el `.jar` solo con Java 21 | La API, con el perfil `prod` ([ADR 0009](0009-perfiles-dev-y-prod.md)) y un usuario sin permisos de administrador |
| `frontend` | `frontend/Dockerfile`: compila con Node 24 y entrega el build con nginx, también sin permisos de administrador | La app, las cabeceras de seguridad y el paso a la API |

- **Un solo origen.** El navegador le pide todo a nginx: la app en `/` y la API en `/api/`, que nginx pasa al backend sin el `/api` (`frontend/nginx.conf`). Como la API queda en el mismo origen que la app, la CSP puede decir `connect-src 'self'`.
- **Las cabeceras de seguridad.** nginx envía `Content-Security-Policy` (con `script-src 'self'` y `frame-ancestors 'none'`), `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy` en todas las respuestas.
- **La IP de quien inicia sesión.** nginx escribe `X-Forwarded-For` con la IP de quien se conecta y reemplaza la que mande el navegador. El backend la lee con `SERVER_FORWARD_HEADERS_STRATEGY=native`, así que el límite de intentos del login sigue contando por IP ([ADR 0005](0005-limite-de-intentos-de-login.md)).
- **Zod sin `eval`.** Zod 4 prueba al arrancar si puede armar funciones con `new Function`, y la CSP lo bloquea: en cada página quedaba una violación de la CSP en la consola. `frontend/src/utils/zodSinEval.ts` le pide validar sin armar funciones (`z.config({ jitless: true })`), y es el primer import de `main.tsx`.
- **Nada abierto de más.** MySQL y el backend no publican puertos: solo se ven entre ellos, en la red del proyecto. nginx se publica solo en `127.0.0.1:8088` (`MEDIAPI_PUERTO` lo cambia), así que otras PC de la red no lo ven.
- **Separado de lo demás.** Con `name: mediapi`, los contenedores, la red y el volumen empiezan con `mediapi`, y `docker compose` solo toca lo de este proyecto.
- **No arranca solo.** Los servicios no tienen `restart`: al abrir Docker Desktop no se levantan por su cuenta.
- **Los secretos.** Van en un `.env` en la raíz, que Git ignora; `.env.example` explica cada uno. `docker compose` no arranca si falta `DB_PASSWORD`, `JWT_SECRET` o `MYSQL_ROOT_PASSWORD`.

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| El navegador llama directo al backend, publicado en otro puerto | No hace falta el paso por nginx | Dos puertos abiertos, y la CSP y CORS tienen que conocer las dos direcciones | Descartada |
| Publicar también el puerto de MySQL | Se podría abrir la base con MySQL Workbench | Choca con el MySQL local en el puerto 3306 y deja la base abierta fuera de Docker | Descartada: si hace falta, `docker compose exec mysql mysql -u root -p` |
| Entregar el frontend con `vite preview` | Sin nginx | Vite avisa que no es un servidor para producción, y no envía cabeceras de seguridad por su cuenta | Descartada |
| Dependabot también para las imágenes de Docker | Avisaría de versiones nuevas de MySQL, Java, Node y nginx | Propondría saltos de versión mayor de Java y de Node, que el proyecto fija a propósito | Descartada por ahora |

## Consecuencias

- Todavía no se ha arrancado: `docker compose config` lo valida, pero falta probar `docker compose up --build` de punta a punta. La CSP sí se probó, con un servidor de Node que envía las mismas cabeceras que `nginx.conf` y pasa `/api/` a un backend simulado: 17 pantallas, con cada rol y con las ventanas de recepción, cargan sin ninguna violación.
- La primera vez tarda: descarga las imágenes y las dependencias de Maven y de npm. Después, Docker reusa esas capas mientras `pom.xml` y `package-lock.json` no cambien.
- Al arrancar, el backend tarda unos segundos más que nginx: mientras tanto, la API responde 502.
- El usuario `vollmed_app` lo crea el contenedor de MySQL la primera vez, con `DB_PASSWORD`. Si después cambia `DB_PASSWORD`, MySQL sigue con la anterior, porque el usuario ya existe.
- Las variables de entorno de Windows ganan a las de `.env`: si `DB_PASSWORD` o `JWT_SECRET` están en los dos sitios, `docker compose` usa las de Windows.
- Si el contenedor del backend se recrea y cambia de IP, nginx puede responder 502 hasta reiniciar el frontend (`docker compose restart frontend`), porque busca la IP de `backend` al arrancar.
- Es HTTP en `localhost`. En un servidor de verdad hace falta HTTPS, y con él la cabecera `Strict-Transport-Security`.
- Si la letra Inter se entrega desde MediApi en lugar de Google Fonts (ver las [ideas](../ideas/ideas-y-debates.md)), `https://fonts.googleapis.com` y `https://fonts.gstatic.com` salen de la CSP.
- Si el frontend se entrega con otro servidor, hay que llevarle las cabeceras de `frontend/nginx.conf`.
