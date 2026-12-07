# 0011 — Las consultas futuras de quien se suspende o se da de baja se cancelan solas

- **Fecha:** 2026-12-06
- **Estado:** aceptada

## Contexto

Desde BUG-05, la ficha de un médico o de un paciente sigue a su cuenta ([ADR 0006](0006-la-ficha-sigue-a-la-cuenta.md)): si la cuenta se suspende o se da de baja, la ficha se apaga y ya no recibe reservas. Pero sus consultas ya programadas seguían ahí:

- Un médico suspendido no puede iniciar sesión, así que no puede atenderlas ni marcarlas como atendidas.
- El paciente las seguía viendo como programadas, y podía ir a una cita que nadie iba a atender.
- Las de un paciente dado de baja seguían ocupando el horario del médico.

El debate estaba en [`docs/ideas`](../ideas/ideas-y-debates.md) desde BUG-05, con tres opciones.

## Decisión

Al suspender o dar de baja a un médico o a un paciente, el backend cancela sus consultas programadas que todavía no llegan:

- **Cuándo:** en los cuatro caminos que apagan una ficha. Son suspender una cuenta y darla de baja desde el panel de usuarios, dar de baja a un médico desde «Médicos activos» y dar de baja a un paciente (`DELETE /pacientes/{id}`, que puede pedir un administrador o el mismo paciente).
- **Con qué motivo:** «El médico canceló» (`MEDICO_CANCELO`) si es un médico, y «El paciente desistió» (`PACIENTE_DESISTIO`) si es un paciente.
- **Cuáles:** solo las `PROGRAMADA` con fecha posterior a ahora, según el reloj de la clínica. Las que ya pasaron no se tocan, porque el médico pudo atenderlas sin marcarlas.
- **Al reactivar:** no vuelven. El paciente reserva otra vez.

Lo hace `CancelacionPorBaja`, en la misma transacción que apaga la ficha: si algo falla, no se suspende ni se cancela nada.

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Cancelarlas solas | Sin pantallas nuevas, y nadie va a una cita que no se atenderá | Si la suspensión era corta, las citas no vuelven | **Elegida** |
| Mostrárselas al administrador para que las pase a otro médico o las cancele | La cita puede seguir, con otro médico | Una pantalla nueva y una tarea más para el administrador; mientras tanto, la cita sigue «programada» | Descartada |
| Dejarlas como están | No hay que hacer nada | El paciente puede ir a una cita que nadie atenderá | Descartada |

## Consecuencias

- Los avisos del administrador lo dicen: al suspender («Sus consultas futuras se cancelan, y no vuelven al reactivarlo»), al dar de baja una cuenta y al dar de baja a un médico.
- Una consulta cancelada deja de aparecer en las listas del paciente, del médico y de recepción, que solo muestran las programadas. MediApi no envía correos, así que el paciente no recibe otro aviso. Si hiciera falta avisarle, sería otro cambio.
- Pruebas sin Docker: `CancelacionPorBajaTest`, `UsuarioServiceTest` y las de la baja en `MedicoServiceTest` y `PacienteServiceTest`. Con MySQL: `ConsultasAlDarDeBajaConMySQLTest`.
