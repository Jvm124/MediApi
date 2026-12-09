# 0015 — Las consultas duran una hora, empiezan en punto y se reservan hasta 90 días antes

- **Fecha:** 2026-12-09
- **Estado:** aceptada

## Contexto

El 9 de diciembre se probó MediApi de punta a punta con Docker ([ADR 0014](0014-docker-compose-con-nginx.md)). Un paciente reservó una consulta para el año 2222, y el campo de la fecha dejaba escribir años de seis cifras. Al revisar las reglas de la reserva aparecieron tres problemas:

- **No había fecha máxima.** `DatosReservaConsulta` solo pedía una fecha futura (`@Future`), así que cualquiera valía.
- **No había duración.** El formulario aceptaba cualquier minuto, como las 10:23, y el backend solo ve un choque cuando dos consultas del mismo médico tienen exactamente la misma hora. Eso es lo que revisan `ValidadorMedicoConOtraConsultaEnElMismoHorario` y la regla de la V9 (BUG-06). Así, un médico podía tener una consulta a las 10:00 y otra a las 10:30.
- **Un mensaje equivocado.** Con el año 121231, el formulario decía «La cita debe reservarse con al menos 30 minutos de anticipación».

## Decisión

- **Cada consulta dura una hora y empieza en punto**, de lunes a sábado: la primera a las 7:00 y la última a las 17:00, porque la clínica cierra a las 18:00. Son 11 horarios por médico cada día. Lo revisa `ValidadorConsultaALaHoraEnPunto`. Como todas empiezan en punto, comparar la hora exacta alcanza para que dos consultas del mismo médico no se crucen, y la regla de la V9 sigue sirviendo sin cambios.
- **La agenda llega hasta 90 días desde hoy**, según el reloj de la clínica: el último día que se puede reservar es hoy más 90, a cualquier hora del horario. Lo revisa `ValidadorConsultaDentroDeLaAgenda`.
- **El formulario pide el día y la hora por separado**, con `DiaYHoraDeLaConsulta`, en la reserva del paciente y en la de recepción. El calendario va de hoy al último día de la agenda, y la lista tiene las 11 horas. Así no se puede elegir un minuto que no vale, y cada error tiene su mensaje: fecha que no existe, día que ya pasó, día fuera de la agenda, domingo, y hora que ya pasó o para la que faltan menos de 30 minutos.
- Los mensajes del backend sobre la hora quedan en buen español y con tildes: el de la anticipación, el del horario de la clínica y el del médico que ya tiene una consulta a esa hora.

## Alternativas

Para la duración:

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Una hora, en punto | La más simple: la regla de la V9 ya basta | 11 consultas por médico al día | **Elegida** |
| Media hora | El doble de horarios | La lista tendría 22 horas, y no está claro que todas las especialidades quepan en media hora | Descartada por ahora |
| Cualquier minuto, revisando que no se crucen | Libertad para elegir la hora | Hay que buscar choques en rangos de una hora, y la regla de la V9, que compara la hora exacta, ya no frenaría dos reservas que llegan a la vez | Descartada |

Para la agenda:

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Hasta 90 días | Alcanza para un control a tres meses, y la agenda no se llena de fechas lejanas | Para algo más lejano hay que esperar | **Elegida** |
| Sin límite, como antes | Ninguna espera | Se aceptan fechas como el año 2222 | Descartada |

## Consecuencias

- Las consultas que ya estaban guardadas no cambian, aunque empiecen a otro minuto o pasen de los 90 días, como la del año 2222 de la prueba: las reglas solo se revisan al reservar. Esa se puede cancelar desde recepción.
- Las reglas están en dos lugares: el backend decide, y `reservarSchema.ts` las repite para avisar antes de enviar. Si cambian la duración, el horario o los 90 días, hay que cambiar los dos.
- Una hora ya ocupada sigue apareciendo en la lista, y el backend la rechaza con «El médico ya tiene otra consulta en esa misma fecha y hora». Mostrar solo las horas libres sería otro cambio, con un endpoint nuevo.
- El formulario cuenta los días con la fecha del navegador, y el backend con la de Lima. Desde otra zona horaria, el formulario podría aceptar un día que el backend rechaza; entonces se ve el mensaje del backend.
- Pruebas: `ValidadorConsultaALaHoraEnPuntoTest` y `ValidadorConsultaDentroDeLaAgendaTest` en el backend, y `reservarSchema.test.ts` y `DiaYHoraDeLaConsulta.test.tsx` en el frontend.
