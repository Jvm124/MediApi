# 0016 — El paciente cancela desde su panel, y el motivo depende de quién cancela

- **Fecha:** 2026-12-09
- **Estado:** aceptada. Lo que dice sobre el médico lo cambió el [ADR 0021](0021-el-medico-pide-la-cancelacion.md): ya no cancela directo, pide la cancelación.

## Contexto

En la prueba con Docker del 9 de diciembre ([ADR 0014](0014-docker-compose-con-nginx.md)) se vio que solo recepción podía cancelar una cita desde la pantalla. El backend ya dejaba al paciente y al médico cancelar sus propias consultas (`POST /consultas/{id}/cancelar`), con la misma regla de las 24 horas, pero ninguno de los dos tenía el botón: el paciente tenía que llamar a la clínica.

Además, el motivo lo enviaba siempre quien cancelaba, y el backend lo guardaba tal cual. Con una petición hecha a mano, por ejemplo desde Swagger, un paciente podía cancelar su cita diciendo «El médico canceló».

## Decisión

- **El paciente cancela desde «Mis citas».** Cada cita tiene «Cancelar», que primero pregunta «¿Cancelar esta cita?», con «No» y «Sí, cancelar». Al cancelar, la cita sale de la lista y aparece un aviso verde con su fecha y su hora.
- **Hasta 24 horas antes.** Con menos tiempo, «Cancelar» sale desactivado, con la nota «Hasta 24 horas antes». La tarjeta lo calcula con la hora del navegador, que se pone al día sola (`useHoraActual`), y el backend lo sigue revisando con la hora de la clínica.
- **El motivo depende de quién cancela.** Si cancela el paciente, es «El paciente desistió» (`PACIENTE_DESISTIO`), y si cancela el médico, «El médico canceló» (`MEDICO_CANCELO`), como en las cancelaciones por baja ([ADR 0011](0011-las-consultas-de-quien-se-da-de-baja-se-cancelan.md)). Lo pone `ReservaDeConsultas`, y si envían otro, no se usa. Recepción y el administrador cancelan a pedido de alguien, así que eligen el motivo, y el backend se lo exige: sin motivo, responde 400 con «Elige el motivo de la cancelación».
- **El médico, por ahora, sin botón.** El backend ya le deja cancelar sus consultas, pero si lo hiciera desde su agenda, la cita desaparecería de la lista del paciente sin ningún aviso: esa lista solo muestra las citas programadas, y MediApi no envía correos. Mientras tanto, se lo pide a recepción, que puede llamar al paciente.

## Alternativas

Para el motivo:

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Lo pone el backend según quién cancela | Nadie cancela a nombre de otro, y el paciente no tiene que elegir | Recepción sigue eligiéndolo, porque cancela por otros | **Elegida** |
| Lo elige siempre quien cancela, como antes | Un solo caso | Un paciente puede decir que canceló el médico | Descartada |
| Que el paciente también lo elija | Más detalle | Para él, solo una opción tiene sentido | Descartada |

Para el médico:

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Sin botón por ahora | El paciente siempre se entera, porque lo llama recepción | El médico depende de recepción | **Elegida** |
| Botón en su agenda | El médico cancela sin pedírselo a nadie | El paciente no se entera hasta llegar a la clínica | Descartada por ahora |
| Botón, y que el paciente vea también sus citas canceladas, con quién las canceló | El paciente se entera al entrar | Cambia el backend, la lista del paciente y sus pruebas | Queda en [ideas y debates](../ideas/ideas-y-debates.md) |

## Consecuencias

- En la API, el motivo pasa a ser opcional: el paciente y el médico pueden enviar `{}`. Recepción lo sigue enviando, como hasta ahora.
- La regla de las 24 horas está en dos lugares: el backend decide (`ValidadorHorarioAntecedencia`) y `AppointmentCard` la repite para desactivar el botón. Si cambia el plazo, hay que cambiar los dos.
- La tarjeta lee la hora de la cita en la hora local del navegador. Desde otra zona horaria, o con el reloj desajustado, podría dejar pulsar «Cancelar» cuando el backend ya no lo permite; entonces la tarjeta muestra el mensaje del backend.
- Pruebas: `ReservaDeConsultasTest` y `ConsultaControllerTest` en el backend, y `AppointmentCard.test.tsx` y `DashboardPage.test.tsx` en el frontend.
