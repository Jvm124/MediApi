# 0008 — El paciente de mostrador activa su cuenta web con un código de recepción

- **Fecha:** 2026-12-05
- **Estado:** aceptada

## Contexto

Un paciente que recepción da de alta en el mostrador tiene ficha (`Paciente`), pero no cuenta web (`Usuario`). Si después quería entrar a la web, no podía: el registro web rechazaba su correo y su DNI porque ya existían, con «Ya existe un paciente con ese email» o «Ya existe un paciente con ese documento». Es el hallazgo BUG-11 de la [revisión inicial](../revisiones/0001-revision-inicial.md).

Para darle su cuenta hay que crear una cuenta nueva unida a esa ficha, y antes decidir cómo prueba el paciente que la ficha es suya. El DNI y el correo no sirven para eso, porque no son secretos: quien los conozca podría quedarse con la cuenta y, con ella, ver y cancelar las consultas del paciente.

Restricciones:

- Solo herramientas gratuitas. La app no tiene un servicio para enviar correos.
- El correo de la ficha lo escribe recepción, y puede estar mal escrito.
- La activación tiene que ser pública, porque el paciente todavía no tiene cuenta. Hay que frenar a quien pruebe códigos al azar.

## Decisión

**Recepción, que ve al paciente en persona y le pide su DNI, le da un código de un solo uso. Con su DNI, ese código y la contraseña que elige, el paciente activa su cuenta web.**

- **El código** tiene 8 caracteres de un alfabeto sin 0, O, 1, I ni L, que se confunden al leerlos o al dictarlos. Son 31 caracteres, así que hay unos 853 mil millones de códigos posibles. Lo genera `CodigoDeActivacion` con `SecureRandom`, y se muestra en dos grupos de 4, como `K7MX-3QPA`.
- **Generarlo:** `POST /pacientes/{id}/codigo-activacion`, para ADMINISTRADOR y RECEPCIONISTA. En el panel de recepción lo hacen el botón «Código web» de cada paciente y, después de un alta, «Generar su código web». Antes de generarlo, la ventana recuerda pedir el DNI y comprobar el nombre. El código se ve una sola vez, con el correo con el que el paciente entrará y la fecha y la hora en que vence. No se genera si la ficha está de baja, si el paciente ya tiene cuenta web o si otra cuenta ya usa su correo.
- **Guardarlo:** en la base solo queda su huella BCrypt, como con las contraseñas, en dos columnas nuevas y opcionales de `pacientes`: `codigo_activacion` y `codigo_activacion_vence` (migración V10). Vence a los 7 días, con la hora del reloj de la aplicación (SEC-07). Generar otro reemplaza al anterior, y al usarse se borra.
- **Activar la cuenta:** `POST /pacientes/activar-cuenta`, público, con el DNI, el código y la contraseña, que sigue la misma regla que en el registro (`@ContraseniaSegura`). El código vale igual en minúsculas, con espacios o sin guion. Si todo coincide, se crea la cuenta PACIENTE con el correo de la ficha, unida a ella, y la respuesta trae ese correo.
- **Un solo mensaje para los fallos:** un DNI que no existe, un código equivocado y uno vencido responden igual, 400 con «El DNI o el código no son válidos, o el código ya venció», para no revelar cuál falló. Una ficha de baja y un correo que otra cuenta empezó a usar se revisan después del código, con su propio mensaje: solo los ve quien tiene el código.
- **El límite de intentos del login** ([ADR 0005](0005-limite-de-intentos-de-login.md)) también vale aquí. Cada código equivocado cuenta como un fallo, con la clave `dni:` más el DNI en lugar del correo, y también por IP, en el mismo contador de 50 fallos que el login. Con 5 fallos en 15 minutos, ese DNI queda bloqueado 15 minutos, y la activación responde 429 aunque llegue el código correcto. Una ficha de baja o un correo ya usado no cuentan como fallo.
- **En el frontend,** la página pública `/activar-cuenta`, enlazada desde el login y el registro con «¿Te registraron en recepción? Activa tu cuenta». Avisa de un código mal escrito antes de enviarlo, para no gastar un intento. Con la cuenta activa, inicia sesión con el correo que devuelve el backend y se lo muestra al paciente, porque él no lo escribió en la página.
- **El registro web** ya no se queda en «ya existe»: si el correo o el DNI son de una ficha, dice que pida el código en recepción. Con el DNI no revela si esa ficha ya tiene cuenta: el mensaje cubre los dos casos.

## Alternativas consideradas

| Alternativa | A favor | En contra |
|---|---|---|
| Activar la cuenta con el DNI y el correo de la ficha | Sencillo: el paciente no tiene que pasar por recepción. | No son secretos: quien los conozca se queda con la cuenta y con las consultas del paciente. |
| Un enlace de un solo uso enviado al correo de la ficha | Es lo más común, y el paciente no tiene que volver a recepción. | Hace falta un servicio de correo. Si recepción escribió mal el correo, el enlace le llega a otra persona. |
| Una contraseña temporal que recepción le da al paciente | Usa el login que ya existe. | La recepcionista conocería la contraseña, y la cuenta existiría antes de que el paciente la pida. |
| **Un código de un solo uso que da recepción** (elegida) | Recepción comprueba en persona quién es, con su DNI. No necesita servicios externos. El código vence, sirve una vez y se guarda como una contraseña. | El paciente tiene que pedirlo en recepción, y otra vez si lo pierde o se le vence. |

## Consecuencias

- Para tener su cuenta web, el paciente de mostrador pasa por recepción. A cambio, nadie se queda con su cuenta solo por conocer su DNI y su correo.
- El correo que escribe recepción pasa a ser el de la cuenta. Por eso la ventana del código lo muestra: para confirmarlo con el paciente. Hoy no hay forma de corregir el correo de una ficha; queda en [ideas y debates](../ideas/ideas-y-debates.md).
- Quien conozca un DNI puede bloquear 15 minutos su activación con 5 códigos equivocados, como pasa con un correo en el login. Los contadores viven en memoria y se borran al reiniciar el backend.
- Un paciente de mostrador dado de baja sigue sin forma de volver, porque recepción no genera el código de una ficha de baja. Queda en ideas y debates, y el [ADR 0006](0006-la-ficha-sigue-a-la-cuenta.md) lo anota.
- La lista de recepción no muestra quién ya tiene cuenta web. El botón «Código web» sale en todos los pacientes, y si ya la tiene, el backend responde «Este paciente ya tiene cuenta web: puede entrar con su correo».
- Si un día la app tiene un servicio de correo, un enlace de un solo uso podría servir para activar la cuenta sin pasar por recepción y para «Olvidé mi contraseña». Sería un ADR nuevo.
- Una vez aplicada, la V10 no se edita nunca ([ADR 0004](0004-vaciar-v5-y-reparar-su-checksum.md)).
