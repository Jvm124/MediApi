# 0009 — Perfiles `dev` y `prod`, con `dev` por defecto

- **Fecha:** 2026-12-06
- **Estado:** aceptada

## Contexto

Hasta CAL-03 ([revisión inicial](../revisiones/0001-revision-inicial.md)), el backend tenía una sola configuración, pensada para la PC de desarrollo:

- Se conectaba a `localhost/vollmed_api` como `root`, con la URL escrita en `application.properties`. `root` puede tocar todas las bases del servidor, no solo la de MediApi.
- Escribía cada consulta SQL en la consola (`show-sql`).
- Servía Swagger, la documentación de la API, a cualquiera, también en un servidor.
- Aceptaba peticiones del navegador (CORS) solo desde `http://localhost:5173`, escrito en `CorsConfig`. Además, permitía cookies (`allowCredentials`) y exponía la cabecera `Authorization`, cosas que el frontend no usa.
- Dejaba `open-in-view` encendido, el valor por defecto de Spring Boot.

El [ADR 0003](0003-credenciales-locales-en-env.md) había descartado un perfil `local` porque había que activarlo en cada arranque.

## Decisión

- **Perfiles.** `application.properties` tiene lo común, con valores seguros para un servidor: Swagger apagado y sin el SQL en la consola. `application-dev.properties` suma lo de la PC: la base local (la variable `DB_URL` la cambia), el SQL en la consola, Swagger y el frontend de Vite como origen de CORS. `application-prod.properties` suma lo de un servidor: `DB_URL` y `CORS_ORIGENES`, sin valores por defecto.
- **`dev` por defecto.** Con `spring.profiles.default=dev`, si no hay `SPRING_PROFILES_ACTIVE` se usa `dev`. En la PC, en las pruebas y en el CI no hay que activar nada, que era lo que pedía el ADR 0003. En un servidor se define `SPRING_PROFILES_ACTIVE=prod`.
- **Swagger.** `springdoc.api-docs.enabled` y `springdoc.swagger-ui.enabled` valen `false` en la base y `true` en `dev`. Se escriben en los dos lados porque, si faltaran, SpringDoc encendería Swagger y avisaría al arrancar. En `prod`, sus rutas responden 404.
- **CORS por configuración.** `CorsConfig` lee los orígenes de `api.cors.origenes`. Ya no permite cookies ni expone cabeceras: el token viaja en la cabecera `Authorization` y llega en el cuerpo de la respuesta del login.
- **Un usuario de MySQL solo para MediApi.** El backend entra con `DB_USERNAME` en vez de `root`. El README da el SQL para crear `vollmed_app`, con permisos solo sobre `vollmed_api`. Incluye los de crear y cambiar tablas, porque Flyway aplica las migraciones al arrancar.
- **`open-in-view` apagado.** La sesión con la base se cierra al terminar cada transacción, y no al final de la petición. Lo que una respuesta muestra de una relación `LAZY` se carga antes, con `JOIN FETCH`.

## Alternativas consideradas

| Alternativa | A favor | En contra |
|---|---|---|
| Sin perfiles, con una variable de entorno para cada cosa | Un solo archivo de configuración. | Swagger, el SQL en la consola y CORS necesitarían una variable cada uno, y en un servidor es fácil olvidar alguna. |
| Base segura y `dev` activado desde `backend/.env` (`spring.profiles.active=dev`) | Un servidor que olvida el perfil arranca con los valores seguros. | Las pruebas también leen el `.env`: en la PC correrían con `dev` y en el CI sin él, con resultados distintos. |
| **Perfiles `dev` y `prod`, con `dev` por defecto** (elegida) | No hay nada que activar en la PC, en las pruebas ni en el CI, y lo de cada lugar queda junto y a la vista. | Un servidor sin `SPRING_PROFILES_ACTIVE=prod` arranca como `dev`. |

## Consecuencias

- En un servidor hay que definir `SPRING_PROFILES_ACTIVE=prod`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `CORS_ORIGENES` y `JWT_SECRET`. Sin `DB_URL` o sin `CORS_ORIGENES`, la aplicación no arranca.
- Si un servidor olvida el perfil, arranca como `dev`, con Swagger y el SQL en la consola. Pero solo aceptaría peticiones del navegador desde `http://localhost:5173`, así que el frontend publicado no podría usarla y el olvido se notaría enseguida.
- En la PC hay que crear el usuario `vollmed_app` y poner `DB_USERNAME` y su contraseña en `DB_PASSWORD`. Como dice el ADR 0003, una variable de Windows o de IntelliJ con el mismo nombre le gana al `.env`.
- Las pruebas corren con `dev`. Las que usan MySQL siguen con Testcontainers, que pone su propia URL, usuario y contraseña. `PerfilesTest` comprueba qué enciende cada perfil, `CorsTest` qué páginas pueden llamar a la API y `ListasDeConsultasConMySQLTest` que las listas de consultas funcionan sin `open-in-view`.
- Si CAL-06 llevara el token a una cookie `HttpOnly`, CORS tendría que volver a permitir cookies, y haría falta protegerse de CSRF.
- Se borró `application-test.properties`, que apuntaba a `vollmed_api_test` y nadie usaba.
- Queda una idea para antes de desplegar: dos usuarios de MySQL, uno que cambia tablas para Flyway y otro que solo lee y escribe datos para la aplicación (ver [ideas y debates](../ideas/ideas-y-debates.md)).
