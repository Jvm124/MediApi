# 0021 — El médico pide la cancelación, y la aprueba un administrador

- **Fecha:** 2026-12-10
- **Estado:** aceptada. Cambia lo que decía el [ADR 0016](0016-el-paciente-cancela-desde-su-panel.md) sobre el médico.

## Contexto

Desde el [ADR 0016](0016-el-paciente-cancela-desde-su-panel.md), el backend dejaba al médico cancelar sus consultas (`POST /consultas/{id}/cancelar`, con 24 horas de anticipación), con «El médico canceló» como motivo, pero su agenda no tenía el botón. Si lo tuviera, la cita desaparecería de «Mis citas» sin ningún aviso, porque esa lista solo muestra las programadas y MediApi no envía correos. Quedó abierto el debate «¿El médico cancela desde su agenda?» en [ideas y debates](../ideas/ideas-y-debates.md).

Mientras tanto, el médico le pedía a recepción que cancelara, y recepción elegía «El médico canceló». No quedaba por qué el médico no podía atender, ni quién lo había autorizado.

Se decidió que el médico solo cancele con un motivo escrito y con la autorización de la dirección de la clínica, para tener el registro del motivo y poder verificarlo.

## Decisión

- **El médico ya no cancela directo.** `POST /consultas/{id}/cancelar` le responde 403. Lo siguen usando el paciente, recepción y el administrador.
- **El médico pide la cancelación desde su agenda**, con «Pedir cancelación» en la tarjeta de la consulta, y escribe por qué, de 10 a 500 caracteres: `POST /consultas/{id}/pedir-cancelacion`, con `{ "motivo": "…" }`. Solo de sus consultas, solo de una programada y solo antes de su hora; desde la hora, la tarjeta ofrece «Marcar atendida» y «No asistió» ([ADR 0020](0020-no-asistio-y-la-agenda-del-medico.md)). La regla de las 24 horas no se aplica: una urgencia del médico puede ser del mismo día, y quien decide es el administrador.
- **Autoriza el administrador.** Es el rol más alto de MediApi, así que hace de dirección de la clínica. Responde en una página nueva, «Cancelaciones» (`/admin/cancelaciones`), con dos listas: «Por responder», de la más antigua a la más nueva, y «Respondidos», de la última respuesta a la primera, de 10 en 10. Las direcciones son `GET /solicitudes-cancelacion/pendientes`, `GET /solicitudes-cancelacion/respondidas`, `POST /solicitudes-cancelacion/{id}/aprobar` y `POST /solicitudes-cancelacion/{id}/rechazar`, solo para el rol ADMINISTRADOR.
- **Aprobar cancela la consulta** con «El médico canceló» (`MEDICO_CANCELO`). Primero pregunta, porque no se deshace, con el foco en «No». Solo se aprueba si la consulta sigue programada y todavía no llega su hora. Como MediApi no envía correos, el aviso verde da el teléfono del paciente para llamarlo.
- **Rechazar exige una respuesta**, de hasta 500 caracteres. La consulta sigue programada, y el médico ve la respuesta en su tarjeta. Si todavía necesita cancelar, vuelve a pedirlo.
- **Un pedido que ya no sirve se cierra rechazándolo.** Si la consulta ya se canceló, ya se atendió o ya llegó su hora, «Aprobar» se desactiva, y la tarjeta dice por qué. El administrador lo rechaza, con su respuesta, y queda en el registro.
- **Una consulta tiene a lo más un pedido por responder.** Lo revisa `SolicitudesDeCancelacion`, y si dos pedidos llegan a la vez, lo frena la base: `V12` crea la tabla `solicitudes_cancelacion` con una columna generada, `consulta_pendiente`, que solo tiene valor mientras el pedido está pendiente, y una regla `UNIQUE` sobre ella, como la de `V9` con las consultas.
- **Queda el registro.** Cada pedido guarda la consulta, quién lo pidió y cuándo, el motivo, el estado (`PENDIENTE`, `APROBADA` o `RECHAZADA`), quién respondió, cuándo y la respuesta. Ningún pedido se borra: «Respondidos» los muestra todos.
- **En su agenda, el médico ve el último pedido de cada consulta:** «Cancelación pedida», en lugar del botón, mientras espera; y la respuesta, si se rechazó. `GET /consultas/medico` lo manda en `cancelacion`.
- **Recepción y el administrador ya no eligen «El médico canceló»** al cancelar: el backend responde 400 con «Si el médico no puede atender, pide la cancelación desde su agenda, y la aprueba un administrador». Ese motivo solo lo ponen un pedido aprobado y las cancelaciones por baja ([ADR 0011](0011-las-consultas-de-quien-se-da-de-baja-se-cancelan.md)).
- **Los términos lo cuentan:** el médico no cancela las citas por su cuenta, y quien administra MediApi ve el nombre y el teléfono del paciente de una cita cuya cancelación pidió el médico, para avisarle.

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| El médico pide, y el administrador aprueba o rechaza | Quedan el motivo, quién autorizó y cuándo. El paciente se entera, porque lo llama la clínica | Un paso más. Si nadie responde a tiempo, la consulta sigue programada | **Elegida** |
| Un botón para que el médico cancele directo, con su motivo | Más rápido | Nadie lo autoriza, y el paciente no se entera | Descartada |
| Que siga cancelando recepción, a pedido del médico | Ya existe | No queda el motivo del médico ni quién lo autorizó | Descartada |
| Un rol nuevo de dirección, que solo autorice | Separa a quien administra las cuentas de quien autoriza | Un rol más, con sus cuentas, su menú y sus permisos. Hoy el administrador es el rol más alto | Por ahora no |
| Un estado nuevo de la consulta, como «Cancelación pedida» | Sin tabla nueva | Se pierden los pedidos rechazados. La regla de `V9` y los validadores de la reserva miran las programadas, y habría que cambiarlos | Descartada |
| Exigirle al pedido 24 horas de anticipación, como al paciente | Una sola regla | Una urgencia del médico puede ser del mismo día | Descartada |
| Avisarle al paciente por correo | Se entera sin una llamada | MediApi no envía correos: hace falta un servicio de envío | Por ahora no |

## Consecuencias

- La base tiene una tabla nueva, en una migración nueva (`V12`). `V10` y `V11` no cambian.
- La consulta cancelada sigue saliendo de «Mis citas» sin aviso dentro de la app: alguien de la clínica tiene que llamar al paciente, y MediApi no registra si lo llamó.
- **Pendiente: el menú no dice cuántos pedidos esperan.** El administrador tiene que entrar a «Cancelaciones» para verlos.
- **Pendiente: el médico no retira un pedido.** Si ya no necesita cancelar, se lo dice al administrador, que lo rechaza.
- **Pendiente: los pedidos que ya no sirven no se cierran solos.** Siguen en «Por responder» hasta que el administrador los rechaza.
- Las pruebas del backend: `SolicitudesDeCancelacionTest` (quién pide, hasta cuándo, una a la vez, aprobar y rechazar, y una vez respondida, ya no cambia), `SolicitudesDeCancelacionConMySQLTest` (con MySQL de verdad: la regla de `V12` y el orden de las listas), `SolicitudDeCancelacionControllerTest` (solo el administrador: 200, 403 y 401, y la respuesta obligatoria), `ConsultaControllerTest` (quién cancela, quién pide y el motivo de 10 a 500 caracteres) y `ReservaDeConsultasTest` (nadie elige «El médico canceló», y la agenda lleva el último pedido). Las del frontend: `MedicoAppointmentCard.test.tsx` (el pedido, su motivo y su estado), `MedicoDashboardPage.test.tsx`, `AdminCancelacionesPage.test.tsx` (las dos listas, aprobar, rechazar y los pedidos que ya no sirven), `RecepcionConsultasPage.test.tsx`, `cancelacionesApi.test.ts`, `appointmentsApi.test.ts` y `AppRoutes.test.tsx`.
