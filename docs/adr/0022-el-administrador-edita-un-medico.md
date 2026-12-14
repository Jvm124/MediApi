# 0022 — El administrador corrige los datos de un médico

- **Fecha:** 2026-12-10
- **Estado:** aceptada.

## Contexto

En la prueba con Docker del 9 de diciembre ([ADR 0014](0014-docker-compose-con-nginx.md)) se vio que el administrador no podía corregir los datos de un médico: en «Médicos», cada uno tenía solo «Dar de baja». El backend sí tenía `PUT /medicos/{id}`, para el rol ADMINISTRADOR, pero ninguna pantalla lo usaba, y aceptaba casi cualquier cosa: cada dato era opcional, el que no llegaba quedaba como estaba, y un nombre vacío, o con solo espacios, se guardaba.

El médico corrige su teléfono y su dirección desde «Mi perfil» (`PUT /medicos/me`). Su nombre y su especialidad, no: los pone el administrador al darlo de alta.

La especialidad pide un cuidado más: la consulta no la guarda, la toma de su médico. Si cambiara la de un médico con consultas programadas, el paciente que reservó Cardiología vería Dermatología en «Mis citas», y la regla de una consulta por especialidad al día (`ValidadorPacienteSinOtraConsultaDeLaEspecialidadEnElDia`) contaría con la especialidad nueva.

## Decisión

- **«Editar» en cada médico de la lista**, en la tabla y en las tarjetas, junto a «Dar de baja». Lleva a una página nueva, `/admin/medicos/{id}`, solo para el rol ADMINISTRADOR.
- **Se corrigen el nombre, la especialidad, el teléfono y la dirección.** La página carga al médico con `GET /medicos/{id}` y guarda con `PUT /medicos/{id}`. Al guardar, el formulario queda con lo que guardó el backend, y un aviso verde dice «Se guardaron los datos de…», con el nombre del médico.
- **El DNI y el correo se ven, pero no cambian.** El DNI es la identidad del médico, y el correo es el usuario con el que entra a MediApi.
- **El PUT pide la ficha completa, con las reglas del alta.** El nombre no puede estar vacío, el teléfono es un celular de 9 dígitos que empieza con 9, y la especialidad y la dirección son obligatorias; la dirección, con su calle, su barrio o distrito, su ciudad, su código postal de 5 dígitos y su departamento (`DatosDireccion`). Si falta algo, responde 400. El nombre se guarda sin los espacios de los lados. El formulario usa las mismas reglas y los mismos avisos que el alta de médicos (`registrarMedicoSchema`).
- **Con consultas programadas, la especialidad no cambia.** El backend responde 400 con «No se puede cambiar la especialidad mientras el médico tenga consultas programadas», y la página lo muestra. El formulario lo avisa antes, debajo de la especialidad: «No cambia si el médico tiene consultas programadas.» Los otros datos sí cambian, y las consultas atendidas o canceladas no lo impiden.
- **Solo se edita a un médico activo.** Con uno dado de baja, el backend responde 400 con «El médico está suspendido o dado de baja», como al pedir su detalle.

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Una página para editar, con la ficha completa | Los mismos campos y avisos que el alta, y se ve todo antes de guardar | Una página más | **Elegida** |
| Editar en la misma fila de la lista | No se cambia de página | La dirección tiene siete campos, y en un celular no caben en una fila | Descartada |
| Seguir con el PUT de datos opcionales | Se manda solo lo que cambia | Un nombre vacío se guardaba. El formulario manda siempre todo | Descartada |
| Dejar cambiar el correo y el DNI | Corrige un error de tipeo | El correo es su usuario para entrar, y los dos son únicos en la base (`V1` y `V3`): cambiarlos pide revisar duplicados y avisarle al médico | Por ahora no |
| Cambiar la especialidad aunque tenga consultas programadas | Más simple | El paciente vería una especialidad distinta de la que reservó | Descartada |
| Cambiarla y cancelar sus consultas programadas | La especialidad cambia en el acto | Los pacientes perderían sus citas sin aviso. Para cancelar está el pedido del [ADR 0021](0021-el-medico-pide-la-cancelacion.md) | Descartada |
| Guardar la especialidad en cada consulta | Las consultas no cambiarían con el médico | Una columna nueva en `consultas`, con su migración, y la reserva y los validadores tendrían que usarla | Por ahora no |

## Consecuencias

- La base no cambia: no hay migración nueva.
- Para cambiar la especialidad de un médico con consultas programadas, primero se atienden o se cancelan.
- **Pendiente: las consultas pasadas toman la especialidad nueva.** Las atendidas y las canceladas de un médico al que se le cambió la especialidad la muestran con la nueva, porque la consulta no la guarda.
- **Pendiente: no queda registro de los cambios.** MediApi no guarda quién corrigió los datos de un médico, ni cuándo, ni qué decían antes.
- **Pendiente: el correo y el DNI de un médico no se corrigen desde la app.**
- Las pruebas del backend: `MedicoServiceTest` (corrige los datos y quita los espacios del nombre; la especialidad cambia sin consultas programadas y no cambia con ellas; a un médico de baja no se le edita), `EditarMedicoConMySQLTest` (con MySQL de verdad: la base encuentra las consultas programadas de ese médico, y solo esas) y `MedicoControllerTest` (solo el administrador: 200, 403 y 401; y sin un dato, o con uno mal escrito, 400). Las del frontend: `AdminMedicoEditarPage.test.tsx` (carga, guarda, valida y muestra los errores del backend), `AdminMedicosPage.test.tsx` (el enlace «Editar»), `medicosApi.test.ts` y `AppRoutes.test.tsx`.
