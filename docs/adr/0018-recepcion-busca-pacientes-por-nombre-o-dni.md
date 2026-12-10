# 0018 — Recepción busca pacientes por nombre o DNI

- **Fecha:** 2026-12-09
- **Estado:** aceptada

## Contexto

En la prueba con Docker del 9 de diciembre ([ADR 0014](0014-docker-compose-con-nginx.md)) se vio que recepción no podía buscar a un paciente:

- La lista de recepción mostraba a los pacientes de 10 en 10, por nombre. Para encontrar a uno había que pasar páginas.
- `GET /pacientes` no filtraba nada.
- La lista no mostraba el DNI, que es lo que el paciente da en el mostrador.

## Decisión

- `GET /pacientes` acepta `?buscar=`, y sin él devuelve a todos los pacientes activos, como antes. La búsqueda también va por páginas.
- Si el texto son solo números, se busca el **comienzo del DNI**: «4123» encuentra 41234567, pero «1234» no, aunque esté en medio.
- Si tiene letras, se busca una **parte del nombre**: «pere» encuentra a «Luis Pérez».
- **Ni las tildes ni las mayúsculas importan.** Eso no lo hace el código: lo hace MySQL, porque la tabla compara textos con la intercalación `utf8mb4_0900_ai_ci`, la de MySQL 8 cuando ninguna migración elige otra. `ai` quiere decir que no distingue tildes (*accent insensitive*) y `ci`, que no distingue mayúsculas (*case insensitive*). Con ella, la ñ también se encuentra escrita con n.
- **`%` y `_` se buscan tal cual.** En SQL son comodines de `LIKE`, pero las consultas derivadas de Spring Data (`Containing`, `StartingWith`) los escapan.
- La lista trae el DNI de cada paciente. En la tabla va debajo del nombre y en el celular, en la tarjeta.
- La pantalla busca cuando se deja de escribir durante 300 ms, desde la primera página, para no pedir la lista con cada letra. Si una respuesta vieja llega después de la nueva, se descarta.

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Un solo campo: números para el DNI, letras para el nombre | Recepción no elige nada: escribe lo que el paciente le dice | «Luis 4123» busca un nombre, no un DNI | **Elegida** |
| Dos campos, uno para el nombre y otro para el DNI | Cada uno es explícito | Más pantalla para lo mismo | Descartada |
| Buscar también por correo o teléfono | Más formas de encontrar a alguien | En el mostrador se pide el nombre o el DNI | Descartada por ahora |
| Filtrar en el navegador, como «Mis citas» | Sin cambios en el backend | El navegador solo tiene la página que ve, de 10 en 10 | Descartada |
| Quitar las tildes en Java, sin depender de MySQL | No depende de la intercalación | Habría que guardar el nombre dos veces, con y sin tildes | Descartada |

## Consecuencias

- Si una migración cambiara la intercalación de la tabla `pacientes` (por ejemplo, a `utf8mb4_bin`), «perez» dejaría de encontrar a «Pérez». La prueba `BuscarPacientesConMySQLTest` lo detectaría: corre contra un MySQL de verdad con Testcontainers, y en el CI siempre se ejecuta.
- La búsqueda por nombre usa `LIKE '%texto%'`, que no aprovecha índices. Con los pacientes de una clínica no se nota; con muchos miles, habría que pensar en un índice de texto completo.
- `PacienteServiceTest` prueba qué consulta elige el servicio, `PacienteControllerTest` que solo recepción y el administrador buscan, y `RecepcionPage.test.tsx` la espera de 300 ms, el aviso sin resultados, las páginas con la misma búsqueda y las respuestas viejas.
