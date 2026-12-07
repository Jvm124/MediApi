# 0013 — Tailwind CSS 4, y los navegadores que admite la app

- **Fecha:** 2026-12-06
- **Estado:** aceptada

## Contexto

El frontend usaba Tailwind CSS 3.4. Dependabot propuso la versión 4 en el [PR #12](https://github.com/Jvm124/MediApi/pull/12): se fusionó sin migrar, el build falló y se revirtió con el [PR #14](https://github.com/Jvm124/MediApi/pull/14). Desde entonces, `.github/dependabot.yml` ignoraba las versiones mayores de `tailwindcss` hasta hacer la migración aparte (ver el seguimiento de la [revisión inicial](../revisiones/0001-revision-inicial.md)).

Tailwind 4 se configura en el CSS, con `@theme`, en vez de `tailwind.config.js`, y trae su propio plugin de Vite. Además, usa funciones nuevas de CSS, como `@property`, `color-mix()` y los colores OKLCH, así que solo funciona bien desde Safari 16.4, Chrome 111 y Firefox 128. Tailwind 3 funcionaba en navegadores más viejos.

## Decisión

Pasar a Tailwind 4.3 con la herramienta oficial (`npx @tailwindcss/upgrade`), con estos cambios:

- **Plugin de Vite** (`@tailwindcss/vite`) en vez del de PostCSS, que es el que deja la herramienta: Tailwind lo recomienda para proyectos con Vite. Ya no hacen falta `postcss.config.js`, `postcss` ni `autoprefixer`, porque Tailwind pone los prefijos de cada navegador.
- **La configuración en `src/index.css`:** los colores `primary` y `secondary` y la letra Inter van en `@theme`, y se borró `tailwind.config.js`. Las clases propias `btn-primary` e `input-field` se declaran con `@utility`.
- **Lo que Tailwind 3 hacía por su cuenta se mantiene**, con cuatro reglas en `src/index.css`: un borde sin color es gris claro, el texto de ejemplo de los campos es gris, los botones muestran la mano al pasar el mouse y las ventanas `<dialog>` salen en el centro. Sin la última, las ventanas de recepción («Código web» y «Corregir») salían arriba a la izquierda.
- **La app admite Safari 16.4, Chrome 111 y Firefox 128, o más nuevos.**

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Tailwind 4 con el plugin de Vite | Es la versión que recibe mejoras; compila más rápido; menos archivos y dependencias | Deja fuera a los navegadores anteriores a 2023 | **Elegida** |
| Tailwind 4 con el plugin de PostCSS | Es lo que deja la herramienta oficial | Un archivo y una dependencia más para lo mismo | Descartada |
| Quedarse en Tailwind 3.4 | Funciona en navegadores más viejos | Ya casi no recibe cambios, y la documentación y los ejemplos nuevos son de la 4 | Descartada |

## Consecuencias

- En un navegador más viejo, la app se ve rota: faltan colores y espacios en muchas partes. Le pasaría, por ejemplo, a un iPhone 7 o anterior, que no pasa de iOS 15. Safari 16.4 y Chrome 111 son de marzo de 2023, y Firefox 128, de julio de 2024. Chrome y Edge se actualizan solos, en Android y en la computadora.
- Se compararon capturas de antes y de ahora: 23 pantallas o estados (como una ventana abierta o un formulario con errores), en computadora y en celular, con el backend simulado. Lo que cambia a la vista es poco:
  - Los colores de la paleta de Tailwind (rojo, verde, ámbar y grises) ahora están en OKLCH, y algunos se ven un poco más vivos, como el rojo de los errores. Los de MediApi (`primary` y `secondary`) no cambian.
  - Tailwind 4 quita el relleno que el navegador pone por su cuenta. Las celdas de las tablas pierden 1 px a los lados y algunas columnas se mueven 1 px. En la tabla de usuarios, «Reactivar» y «Dar de baja» ahora caben en una línea.
  - El campo de fecha y hora mide lo mismo que los demás campos: 2 px menos.
  - `space-y-*` pone el espacio debajo de cada elemento, y no encima del siguiente. Por eso el enlace «Volver a pacientes» queda 4 px más cerca de la tarjeta de abajo.
- `hover:` solo se aplica en pantallas con mouse: en un celular, un botón tocado ya no se queda con el color de «mouse encima».
- `.github/dependabot.yml` ya no ignora las versiones mayores de `tailwindcss`.
- WebStorm sugiere las clases de Tailwind 4 leyendo `src/index.css`. Si deja de sugerirlas, hay que actualizarlo.
