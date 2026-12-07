# 0012 — Recepción corrige el correo de un paciente que todavía no tiene cuenta web

- **Fecha:** 2026-12-06
- **Estado:** aceptada

## Contexto

Recepción escribe el correo del paciente en el alta por mostrador ([ADR 0007](0007-el-correo-del-paciente-es-obligatorio.md)). Cuando el paciente activa su cuenta web con el código de recepción, ese correo pasa a ser el de su cuenta ([ADR 0008](0008-codigo-de-recepcion-para-la-cuenta-web.md)). Si estaba mal escrito, nadie lo podía corregir:

- `PUT /pacientes`, que usa el propio paciente, cambia el nombre, el teléfono y la dirección, pero no el correo.
- Recepción no editaba fichas.

Un correo mal escrito no impide entrar, pero si es el de otra persona, esa persona ya no puede registrarse con él. El debate estaba en [`docs/ideas`](../ideas/ideas-y-debates.md).

## Decisión

Recepción y los administradores corrigen el correo de un paciente **que todavía no tiene cuenta web**, con `PUT /pacientes/{id}/correo`:

- **Dónde:** en la lista de recepción, con «Corregir», junto al correo. A quien ya tiene cuenta no le aparece.
- **Con cuenta:** no se cambia. Ese correo es el de su cuenta, con el que entra, y cambiarlo sin que el paciente lo pida lo dejaría sin saber con qué entrar.
- **Reglas:** el correo nuevo es obligatorio y tiene la forma de un correo, como en el alta. No puede tenerlo otro paciente ni otra cuenta, porque la cuenta del paciente lo usará al activarse.
- **El código web:** si el paciente ya tenía uno, sigue sirviendo. Al activar su cuenta, la cuenta usa el correo que tenga la ficha en ese momento. Antes de generar el código, la ventana muestra el correo para confirmarlo con el paciente.

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Corregir solo sin cuenta | Cubre el caso real (un error de recepción, antes de que el paciente active su cuenta) sin tocar cuentas | Con cuenta, el correo sigue sin poder cambiarse | **Elegida** |
| Corregir también con cuenta, la ficha y la cuenta a la vez | Sirve en todos los casos | Cambia el correo con el que entra una persona sin que ella lo pida, y sin un correo de confirmación nadie comprueba que el nuevo sea suyo | Descartada |
| Dejarlo como está | No hay que hacer nada | Un correo mal escrito se queda así para siempre | Descartada |

## Consecuencias

- Cambiar el correo de quien ya tiene cuenta sigue pendiente. Para hacerlo bien habría que confirmar el correo nuevo con un enlace, y MediApi no envía correos (ver el debate del enlace por correo en [`docs/ideas`](../ideas/ideas-y-debates.md)).
- Pruebas sin Docker: las de `corregirCorreo` en `PacienteServiceTest`, y las de `PUT /pacientes/{id}/correo` en `PacienteControllerTest` (quién puede y qué correos se rechazan). Con MySQL, en `ActivarCuentaConMySQLTest`: la cuenta usa el correo corregido, y no se corrige al correo de otro paciente.
