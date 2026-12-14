# 0023 — Las páginas del API, con el formato estable de Spring Data

- **Fecha:** 2026-12-13
- **Estado:** aceptada.

## Contexto

Las listas largas del API se piden por páginas: los médicos (`GET /medicos`), los pacientes (`GET /pacientes`), los usuarios (`GET /usuarios`) y los pedidos de cancelación ya respondidos (`GET /solicitudes-cancelacion/respondidas`). Los controladores devuelven un `Page` de Spring Data, y Spring lo convertía a JSON tal cual: el `PageImpl`, con `content`, `totalElements`, `totalPages`, `number` y `size`, y otros campos internos, como `pageable` y `sort`.

En la prueba con Docker del 9 de diciembre ([ADR 0014](0014-docker-compose-con-nginx.md)), el log del backend mostró un aviso de Spring Data: «Serializing PageImpl instances as-is is not supported» (hallazgo 19). Quiere decir que ese JSON sale de cómo está escrita la clase `PageImpl` por dentro, y que una versión nueva de Spring lo puede cambiar sin avisar. El frontend lo lee para mostrar «N en total» y los botones de las páginas, así que un cambio así lo rompería sin que nada falle al compilar.

## Decisión

- **Las páginas salen como `PagedModel`, el formato que Spring Data mantiene estable.** Lo activa una línea de `application.properties`, `spring.data.web.pageable.serialization-mode=via-dto`, y vale para todas las listas por páginas, las de hoy y las que vengan. Los controladores siguen devolviendo `Page`.
- **El JSON queda así:** la lista va en `content`, y el tamaño, el número de la página (desde 0) y los totales van aparte, en `page`:

```json
{
  "content": [],
  "page": { "size": 10, "number": 0, "totalElements": 11, "totalPages": 2 }
}
```

- **El frontend lee los números de `page`.** El tipo `Page<T>` (`types/usuario.types.ts`) tiene esa forma, y las páginas de médicos, usuarios, pacientes y cancelaciones leen `page.totalElements`, `page.totalPages` y `page.number`.
- **Una prueba fija el formato.** `PacienteControllerTest` comprueba que la lista de pacientes trae `page` con sus cuatro números, y que ya no trae `totalElements` ni `pageable` sueltos.

## Alternativas

- **Dejarlo como estaba y apagar el aviso en el log.** Descartada: el problema no es el aviso, sino que el JSON puede cambiar con una versión de Spring.
- **Un DTO propio con los campos de antes** (`content`, `totalElements`, `totalPages`, `number` y `size`). El frontend no habría cambiado, pero cada controlador tendría que convertir su `Page`, y una lista nueva que se olvidara de hacerlo volvería a salir como `PageImpl`. Spring Data ya trae ese DTO, `PagedModel`, y es lo que recomienda el mismo aviso.
- **`@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)` en una clase de configuración.** Hace lo mismo que la propiedad, pero pide una clase nueva; la propiedad es una línea, junto al resto de la configuración.

## Consecuencias

- **Cambia el JSON de las cuatro listas por páginas.** Quien use el API por fuera del frontend (Swagger, Postman u otra aplicación) tiene que leer los totales en `page`. El backend y el frontend cambian en el mismo PR, así que no hay un momento en que no se entiendan.
- **El JSON ya no trae los campos internos del `PageImpl`** (`pageable`, `sort`, `first`, `last`, `numberOfElements` y `empty`). El frontend no los usaba.
- **El aviso ya no sale en el log.**
