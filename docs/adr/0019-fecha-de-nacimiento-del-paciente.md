# 0019 — La fecha de nacimiento del paciente

- **Fecha:** 2026-12-10
- **Estado:** aceptada

## Contexto

En la prueba con Docker del 9 de diciembre ([ADR 0014](0014-docker-compose-con-nginx.md)) se vio que MediApi no guardaba la fecha de nacimiento: el médico no sabía la edad de quien atendía. Se decidió:

- Pedirla al registrarse, y que sea obligatoria.
- Que la edad suba sola en cada cumpleaños.

## Decisión

- **Se guarda la fecha, no la edad.** La migración V11 agrega la columna `fecha_nacimiento` (DATE) a `pacientes`. La edad se calcula cada vez con `Period.between(fecha, hoy).getYears()`, los años cumplidos, así que sube sola el día del cumpleaños. Quien nació un 29 de febrero los cumple el 1 de marzo en los años sin 29.
- **«Hoy» es el día en Lima**, con el reloj de la app (`ConfiguracionDelReloj`), también en la regla de la fecha: el validador de `@FechaDeNacimiento` le pide la hora al reloj que Spring le da a Bean Validation.
- **Es obligatoria, desde el 1 de enero de 1900 hasta hoy**, en el registro web (`POST /pacientes`) y en el alta por mostrador (`POST /pacientes/registro-staff`). Hoy también vale: un recién nacido. Llega como `AAAA-MM-DD`, que es lo que manda el calendario del navegador (`<input type="date">`); escrita de otra forma, responde 400. El frontend repite la regla (`datosPersonalesSchema.ts`) para avisar antes de enviar, con un solo aviso por fecha.
- **El médico ve la edad, no la fecha**, en su agenda (`pacienteEdad` en `GET /consultas/medico`): es lo que necesita, y así ve menos datos personales.
- **El paciente ve su fecha en «Mi perfil»**, solo para leer, como su DNI ([ADR 0017](0017-el-paciente-ve-y-corrige-su-ficha.md)).
- **Quien se registró antes de V11 la completa una vez**, desde «Mi perfil» (`PUT /pacientes/me/fecha-nacimiento`). Hasta entonces su columna vale NULL y el médico no ve su edad. Después ya no la cambia: si manda otra, responde 400 («Tu fecha de nacimiento ya está registrada»); mandar la misma otra vez no es un error.
- Los términos y la política de privacidad dicen que se guarda la fecha de nacimiento y que el médico ve la edad.

## Alternativas

| Opción | A favor | En contra | Resultado |
|---|---|---|---|
| Guardar la fecha y calcular la edad | La edad siempre está al día, sin nada que la actualice | Se calcula en cada consulta, aunque es una resta | **Elegida** |
| Guardar la edad y sumarle 1 cada año | Se lee sin calcular | Hace falta una tarea diaria que la suba, y si falla, queda mal. Sin la fecha, no se sabe qué día sube | Descartada |
| Pedir solo el año de nacimiento | Menos datos | La edad puede fallar por uno, según el mes | Descartada |
| Mostrarle al médico la fecha | Más información | Necesita la edad; la fecha es un dato personal de más | Descartada |
| Que recepción complete la fecha de los pacientes antiguos | No depende del paciente | Recepción todavía no corrige fichas (ver Consecuencias) | Por ahora no |
| Una migración que les ponga una fecha a los pacientes antiguos | La columna sería NOT NULL desde ya | No hay de dónde sacar la fecha: sería un dato inventado | Descartada |

## Consecuencias

- La columna admite NULL por los pacientes antiguos. Cuando todos la tengan, otra migración podría hacerla NOT NULL.
- **Pendiente: corregir una fecha mal escrita.** El paciente no la cambia, y recepción todavía no corrige el nombre, el DNI ni la fecha de una ficha. Hace falta una pantalla para eso, que registre quién corrigió qué.
- **Pendiente: los menores de edad.** La regla acepta cualquier fecha desde 1900, también la de un niño. Los términos piden ser mayor de edad para crear una cuenta, pero todavía no se decidió cómo se registra a un menor (es uno de los `<Falta>` de los términos), y el registro web no rechaza a un menor.
- Las pruebas del backend: `FechaDeNacimientoTest` (la regla, con un reloj parado en Lima), `PacienteTest` (la edad, con el cumpleaños y el 29 de febrero, y completar la fecha), `PacienteServiceTest`, `ReservaDeConsultasTest` (la edad en la agenda, con el día de Lima), `PacienteControllerTest` (400, 401, 403 y el formato) y `FechaDeNacimientoConMySQLTest`. Esta última guarda y lee la columna en un MySQL de verdad: la app no crea las tablas (`ddl-auto=none`), así que si el nombre de la columna no coincidiera, solo ahí se vería. Se salta sin Docker, y en el CI siempre se ejecuta.
- Las del frontend: `dias.test.ts`, `datosPersonalesSchema.test.ts`, `RegisterPage.test.tsx`, `RecepcionPage.test.tsx`, `PacientePerfilPage.test.tsx` y `MedicoAppointmentCard.test.tsx`. Corren con la hora de Lima (`TZ` en `vite.config.ts`), en el equipo y en el CI, que usa la hora UTC: así, una fecha leída en UTC por error, que en Lima ya es otro día desde las 7 de la noche, también falla en el CI.
