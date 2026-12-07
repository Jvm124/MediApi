# 0010 — El token de la sesión sigue en `sessionStorage`

- **Fecha:** 2026-12-06
- **Estado:** aceptada

## Contexto

CAL-06 ([revisión inicial](../revisiones/0001-revision-inicial.md)) dejó para debatir dónde guarda el frontend el token de la sesión. Así funciona hoy:

- Al iniciar sesión, el backend devuelve el token en el cuerpo de la respuesta. Es un JWT que vence a las 2 horas.
- `AuthProvider` lo guarda en `sessionStorage`, con `tokenStorage.ts`. Ese almacenamiento es de cada pestaña y se borra al cerrarla.
- `axiosClient` lo envía en cada petición, en la cabecera `Authorization: Bearer …`. En el backend, `SecurityFilter` lo valida y comprueba que la cuenta siga activa, así que suspender una cuenta corta su acceso al momento.
- «Cerrar sesión» solo lo borra del navegador. El servidor no se entera, así que una copia del token seguiría valiendo hasta que venza.
- Como no hay cookies, la protección contra CSRF está apagada, y CORS no permite cookies ([ADR 0009](0009-perfiles-dev-y-prod.md)).

El riesgo es un XSS: que un atacante logre ejecutar su propio JavaScript dentro de la página. Ese script podría leer `sessionStorage` y llevarse el token. Al revisar el frontend no se encontró por dónde podría entrar:

- No se usa `dangerouslySetInnerHTML`, `innerHTML` ni `eval`, y React escapa todo el texto que muestra.
- Ninguna de las 8 dependencias (axios, React, React Router, React Hook Form, zod, los íconos de lucide-react…) muestra HTML crudo.
- Lo único que se carga de otro sitio es la hoja de estilos de Google Fonts, que no es un script.

## Decisión

- **El token sigue en `sessionStorage`** y viaja en la cabecera `Authorization`.
- **Sin HTML crudo.** El lint prohíbe `dangerouslySetInnerHTML`, la forma de React de mostrar HTML sin escaparlo, con la regla `no-restricted-syntax` de `eslint.config.js`. El CI pasa el lint en cada PR, así que no puede llegar a `main`.
- **Sin cookies.** `axiosClient` ya no sugiere activar `withCredentials`. Su comentario, el de `tokenStorage.ts` y el de `CorsConfig` apuntan a este ADR.
- **CSP antes de desplegar.** El servidor que entregue el frontend tiene que enviar la cabecera `Content-Security-Policy` con `script-src 'self'`, para que el navegador solo ejecute los scripts del propio sitio. Es la defensa fuerte contra el XSS.

## Alternativas consideradas

| Alternativa | A favor | En contra |
|---|---|---|
| **Token en `sessionStorage`, con defensas contra el XSS** (elegida) | Poco trabajo. Funciona en cualquier hosting, aunque el frontend y el backend queden en dominios distintos. | Con un XSS, el script podría llevarse el token y usarlo hasta que venza. |
| Token en una cookie `HttpOnly` | JavaScript no puede leer la cookie, así que un XSS no se lleva el token. | Un XSS igual puede hacer peticiones con la sesión mientras la página esté abierta. Hace falta la cookie en el login, un `POST /logout`, protección contra CSRF, CORS con credenciales, `withCredentials` en axios, y cambios en `AuthProvider`, en el manejo del 401 y en las pruebas. Además, el frontend y el backend tienen que estar en el mismo sitio: si no, la cookie es «de terceros», y navegadores como Safari la bloquean. Con hosting gratuito, lo normal es que queden en dominios distintos. |
| Token en memoria, con otro de renovación en una cookie `HttpOnly` | El token no queda guardado en el navegador, y JavaScript no puede leer el de renovación. | La misma limitación de la cookie al desplegar, y más trabajo todavía: un endpoint para renovar el token, y pedir uno nuevo cada vez que se recarga la página. |

## Consecuencias

- Si apareciera un XSS, el token se podría robar y usar hasta que venza, como mucho 2 horas. Suspender la cuenta corta ese acceso antes, porque `SecurityFilter` revisa la cuenta en cada petición.
- No se puede mostrar HTML crudo. Si algún día hiciera falta, por ejemplo para un texto con formato, ese HTML tendría que pasar antes por un limpiador como DOMPurify, y la regla se desactivaría solo en esa línea, con un comentario que explique por qué.
- Antes de desplegar hay que configurar la CSP. Sin ella, la defensa contra el XSS depende solo de que el código no le deje ninguna entrada. Está en el README y en los pendientes de [ideas y debates](../ideas/ideas-y-debates.md).
- Hay que revisar esta decisión si al desplegar el frontend y el backend quedan en el mismo sitio, por ejemplo si el backend entrega el frontend: la cookie ya no sería de terceros, y pasar a ella costaría menos. Habría que volver a permitir cookies en `CorsConfig` (`allowCredentials`), protegerse de CSRF y hacer que axios envíe las cookies (`withCredentials`).
