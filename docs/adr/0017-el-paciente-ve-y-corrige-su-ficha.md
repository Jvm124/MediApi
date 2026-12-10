# 0017 — El paciente ve su ficha y corrige su teléfono y su dirección

- **Fecha:** 2026-12-09
- **Estado:** aceptada

## Contexto

En la prueba con Docker del 9 de diciembre ([ADR 0014](0014-docker-compose-con-nginx.md)) se preguntó por la talla, el peso y la edad del paciente. Antes de sumar datos faltaba lo básico: el paciente no tenía dónde ver su ficha.

- El backend tenía `PUT /pacientes`, con el que el paciente cambiaba su nombre, su teléfono y su dirección. Ninguna pantalla lo usaba, no tenía pruebas y aceptaba un nombre vacío.
- Para leer una ficha estaba `GET /pacientes/{id}`, que es solo de recepción y del administrador.
- El médico ya tenía lo suyo: `GET` y `PUT /medicos/me`, y su página «Mi perfil», donde cambia solo su teléfono y su dirección.

## Decisión

- **«Mi perfil» del paciente, en `/paciente/perfil`.** Muestra su nombre, su DNI y su correo, solo para leer, y deja corregir su teléfono y su dirección, con los mismos campos y avisos que el registro (`CamposDireccion`). Está en el menú del paciente, junto a «Mis citas» y «Reservar cita».
- **`GET` y `PUT /pacientes/me`, como `/medicos/me`.** La ruta no lleva id: el backend sabe de quién es la ficha por el token, así que nadie puede pedir la de otro cambiando un número. El `PUT` pasa de `/pacientes` a `/pacientes/me`; como ninguna pantalla lo usaba, no se rompe nada.
- **El nombre no se cambia desde aquí.** Va con el DNI, y es el que ven recepción y el médico en las citas. Como el médico, el paciente cambia solo su teléfono y su dirección. El correo tampoco, porque es con el que entra ([ADR 0012](0012-recepcion-corrige-el-correo-sin-cuenta-web.md)).
- **La edad, la talla y el peso, después.** La edad necesita la fecha de nacimiento: una columna nueva (V11) y sus propias decisiones, como si se pide al registrarse, si es obligatoria y si la ve el médico. La talla y el peso son datos de salud, sensibles para la Ley 29733 de protección de datos personales, y su lugar es el registro de la consulta que escribe el médico, que todavía no existe.

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| El paciente corrige su teléfono y su dirección | Como el médico, y el nombre sigue al DNI | Un nombre mal escrito no se corrige desde la app | **Elegida** |
| También su nombre, como permitía `PUT /pacientes` | Corrige sus propios errores | Podría poner un nombre distinto del de su DNI | Descartada |
| Que recepción corrija el nombre, con el DNI a la vista | Se corrige sin perder el vínculo con el DNI | Otra pantalla y otro endpoint | Queda en [ideas y debates](../ideas/ideas-y-debates.md) |

## Consecuencias

- `PUT /pacientes` ya no existe: es `PUT /pacientes/me`, y ya no cambia el nombre. El [ADR 0012](0012-recepcion-corrige-el-correo-sin-cuenta-web.md) lo describe como era entonces.
- Si un nombre se registró mal, hoy nadie lo corrige desde la app.
- La tabla `pacientes` (V2) deja el teléfono, el número y el complemento en null. La página los recibe como texto vacío: con un null, zod no dejaba guardar.
- Pruebas: `PacienteServiceTest` y `PacienteControllerTest` en el backend, y `PacientePerfilPage.test.tsx` y `AppRoutes.test.tsx` en el frontend.
