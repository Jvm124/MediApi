# 0020 — «No asistió» y la agenda del médico por días

- **Fecha:** 2026-12-10
- **Estado:** aceptada

## Contexto

En la prueba con Docker del 9 de diciembre ([ADR 0014](0014-docker-compose-con-nginx.md)) se vieron dos problemas en la agenda del médico:

- **Una cita vencida quedaba programada para siempre.** El médico solo podía marcarla como atendida. Si el paciente no venía, nadie podía cerrarla, porque cancelar exige 24 horas de anticipación ([ADR 0016](0016-el-paciente-cancela-desde-su-panel.md)). Seguía en la agenda del médico y en «Mis citas» del paciente.
- **La agenda era una sola lista**, sin separar las consultas de hoy, las de los próximos días y las que ya pasaron.

Se decidió que el médico marque «No asistió» cuando pasa el rango promedio de una consulta, unos 30 minutos por persona.

## Decisión

- **Un estado nuevo, `NO_ASISTIO`**, junto a `PROGRAMADA`, `CANCELADA` y `ATENDIDA`. Como `ATENDIDA`, cierra la consulta: no se borra, cambia de estado, y ya no se puede atender, cancelar ni volver a marcar. No hace falta una migración: `consultas.estado` es un `VARCHAR(50)` sin una lista de valores permitidos.
- **Lo marca el médico de la consulta**, con `POST /consultas/{id}/no-asistio`, como `atender`: solo el rol MEDICO, y solo en sus propias consultas.
- **Desde 30 minutos después de la hora de la consulta** (`Consulta.ESPERA_PARA_NO_ASISTIO`), con la hora de Lima del reloj de la app. Antes, el paciente todavía puede llegar. La consulta sigue ocupando su hora entera ([ADR 0015](0015-consultas-de-una-hora-y-agenda-de-90-dias.md)): los 30 minutos son la espera, no la duración.
- **La agenda se separa en tres partes:** «Días anteriores», con las que quedaron programadas y hay que marcar (solo sale si hay alguna); «Hoy»; y «Próximos días». El día lo decide el navegador con su hora local, como ya hacían las tarjetas con la hora. El backend no cambia: sigue mandando las programadas, de la más próxima a la más lejana.
- **En cada tarjeta**, «Marcar atendida» se puede desde la hora de la consulta, como antes. «No asistió» aparece cuando llega la hora, desactivado hasta los 30 minutos y con un aviso de desde cuándo («No asistió», desde las 10:30 a. m.). «No asistió» primero pregunta, porque no se deshace; «Marcar atendida» no pregunta, como antes. Si el backend rechaza el cambio, su mensaje sale en la misma tarjeta.
- La consulta cerrada sale de la agenda, y un aviso verde dice cuál fue, como al cancelar en «Mis citas».

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| El médico marca «No asistió» | Es quien sabe si el paciente vino, y solo él puede marcar sus consultas | Si no la marca, la consulta sigue programada | **Elegida** |
| Cerrarla sola con una tarea programada, si nadie la marca en el día | Nada queda programado para siempre | No distingue si el paciente faltó o si el médico olvidó marcarla como atendida. Es una tarea más que mantener | Por ahora no |
| Que la marque recepción | Recepción ve llegar a los pacientes | Recepción no ve la agenda del médico, y se decidió que la marque el médico | Descartada |
| Marcarla desde la hora de la consulta, sin esperar | Más simple | El paciente puede llegar tarde: se marcaría antes de tiempo | Descartada |
| Esperar la hora entera del turno | Coincide con el turno de 1 hora | Una consulta dura en promedio unos 30 minutos: pasado ese rango, ya no se le atiende en su turno | Descartada |
| Cancelar la cita vencida | Cancelar ya existe | Exige 24 horas de anticipación, y una cita a la que el paciente faltó no es una cancelada: el registro perdería ese dato | Descartada |
| Que el backend separe la agenda en tres listas | El día lo decidiría el reloj de la clínica | Cambia la respuesta de `GET /consultas/medico` por algo que el navegador ya puede hacer | Por ahora no |

## Consecuencias

- La regla de V9 (una consulta programada por médico y hora) solo mira las programadas: una consulta «No asistió» libera su hora, como una atendida. Como esa hora ya pasó, en la práctica no cambia nada.
- Los validadores de la reserva también miran solo las programadas. Un paciente que faltó a las 10:00 puede reservar otra consulta de la misma especialidad ese mismo día, si queda una hora libre.
- «Mis citas» del paciente solo muestra las programadas: la consulta marcada «No asistió» deja de salir, como una atendida. El paciente todavía no ve su historial: ni las atendidas, ni las canceladas, ni las «No asistió».
- **Pendiente: si el médico no la marca**, la consulta sigue programada, en «Días anteriores» de su agenda y en «Mis citas» del paciente. Si pasa a menudo, se puede cerrar sola con una tarea programada.
- **Pendiente: corregir una marca equivocada.** Ni «Marcar atendida» ni «No asistió» se deshacen desde la app.
- Las pruebas del backend: `ReservaDeConsultasTest` (a las 10:29 todavía no, a las 10:30 sí, otro médico no, y una consulta cerrada no cambia de cierre) y `ConsultaControllerTest` (solo el médico: 200, 403 y 401). Las del frontend: `MedicoAppointmentCard.test.tsx` (los botones según la hora, la pregunta, el foco y los errores), `MedicoDashboardPage.test.tsx` (las tres partes, también a las 8 de la noche, cuando en UTC ya es el día siguiente) y `appointmentsApi.test.ts` (las direcciones, las mismas del controlador).
