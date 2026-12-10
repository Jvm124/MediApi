# Ideas y debates

Aquí queda lo que conversamos y evaluamos. Cuando una idea se vuelve decisión, pasa a [`adr/`](../adr/). Cuando un hallazgo se corrige, se marca como hecho.

## Debates

### 2026-11-09 — ¿Uno o dos repositorios?

- **Pregunta:** ¿conviene tener backend y frontend en el mismo repositorio, como hacen muchas empresas y startups?
- **Conclusión:** sí, cuando un equipo pequeño hace funcionalidades completas (API + pantalla). Separarlos tiene sentido cuando hay equipos distintos con despliegues independientes, algo común en bancos y corporativos grandes.
- **Resultado:** [ADR 0001](../adr/0001-monorepo.md).

### 2026-11-09 — ¿Cambiar el nombre del repositorio en GitHub?

- Se puede hacer en *Settings → Repository name*, y GitHub redirige los enlaces viejos.
- **Conclusión:** no hace falta, porque `MediApi` ya sirve como nombre del proyecto completo.

### 2026-11-09 — ¿Qué stack se usa hoy en Perú?

- Backend: Java + Spring Boot es muy común en banca, seguros y corporativos. Node.js (NestJS/Express) aparece mucho en startups.
- Frontend: React + TypeScript es lo más pedido. Angular sigue presente en corporativos y Next.js va creciendo.
- Prácticas: Git con PRs y revisión de código, Docker, CI/CD con GitHub Actions, nube (sobre todo AWS) y pruebas automatizadas.
- **Conclusión:** el stack de MediApi (Spring Boot + React + TypeScript) va alineado. Falta lo de alrededor: pruebas, Docker, CI y seguridad.
- **Pendiente:** validarlo con ofertas reales (LinkedIn, Computrabajo, Get on Board).

### 2026-12-06 — ¿Token en `sessionStorage` o en cookie `HttpOnly`?

- **Hoy:** el JWT se guarda en `sessionStorage` y se envía en la cabecera `Authorization`. Es simple y se borra al cerrar la pestaña, pero si hubiera un XSS, un script podría leerlo.
- **Alternativa:** que el backend lo envíe en una cookie `HttpOnly` + `Secure` + `SameSite`. JavaScript no puede leerla, pero obliga a manejar CSRF y a configurar CORS con credenciales.
- **Conclusión:** se queda en `sessionStorage`. La cookie no impide que un XSS haga peticiones con la sesión mientras la página está abierta, da mucho trabajo y obliga a que el frontend y el backend estén en el mismo sitio. La defensa fuerte contra el XSS es la cabecera `Content-Security-Policy`, que queda en los pendientes, y el lint prohíbe `dangerouslySetInnerHTML`. Se vuelve a mirar si al desplegar el frontend y el backend quedan en el mismo sitio.
- **Resultado:** [ADR 0010](../adr/0010-el-token-sigue-en-sessionstorage.md). Era CAL-06 en la [revisión inicial](../revisiones/0001-revision-inicial.md).

### Por debatir — ¿Un captcha de verdad en el login?

- **Hoy:** el login limita los intentos fallidos por correo y por IP ([ADR 0005](../adr/0005-limite-de-intentos-de-login.md)). El reCAPTCHA que estaba comentado en el frontend se quitó, porque no protegía nada: se enviaba vacío y el backend no lo verificaba.
- **Idea:** pedir un captcha (reCAPTCHA, hCaptcha o Cloudflare Turnstile, con planes gratuitos), por ejemplo solo después de 2 o 3 fallos, para frenar a los programas antes de que llegue el bloqueo.
- **Requisito:** el backend tiene que verificar cada token con el servicio del captcha, usando una clave secreta. Sin esa verificación no protege nada (SEC-04 en la [revisión inicial](../revisiones/0001-revision-inicial.md)).
- **A decidir** antes de desplegar.

### 2026-12-06 — ¿Qué pasa con las consultas programadas de quien se suspende o se da de baja?

- **Hoy:** desde BUG-05, suspender o dar de baja a un médico o a un paciente desactiva su ficha, así que no recibe reservas nuevas ([ADR 0006](../adr/0006-la-ficha-sigue-a-la-cuenta.md)). Pero sus consultas ya programadas siguen ahí, y un médico suspendido no puede entrar a atenderlas. Desde BUG-04, `GET /consultas/paciente/{id}` también devuelve las de un paciente dado de baja, aunque el panel de recepción solo muestra a los pacientes activos.
- **Opciones:** cancelarlas solas, con un motivo como `MEDICO_CANCELO` o `PACIENTE_DESISTIO`; mostrárselas al administrador para que las reasigne o las cancele; o dejarlas como están.
- **Conclusión:** se cancelan solas, con su motivo, solo las que todavía no llegan, y no vuelven al reactivar la cuenta.
- **Resultado:** [ADR 0011](../adr/0011-las-consultas-de-quien-se-da-de-baja-se-cancelan.md).

### Por debatir — ¿Cómo vuelve un paciente de mostrador dado de baja?

- **Hoy:** un paciente con cuenta web que se dio de baja vuelve cuando un administrador «Reincorpora» su cuenta, porque la ficha sigue a la cuenta ([ADR 0006](../adr/0006-la-ficha-sigue-a-la-cuenta.md)). Uno de mostrador no tiene cuenta que reincorporar, y recepción tampoco puede darle el código para activarla, porque su ficha está de baja ([ADR 0008](../adr/0008-codigo-de-recepcion-para-la-cuenta-web.md)). Si vuelve a la clínica, el alta por mostrador rechaza su DNI porque ya existe. Por ahora, darlo de baja solo lo puede hacer un administrador, por la API (`DELETE /pacientes/{id}`): ninguna pantalla lo hace.
- **Opciones:** un botón para reactivar la ficha, con una lista de pacientes dados de baja, que hoy no existe; o que el alta por mostrador, al encontrar su DNI en una ficha de baja, ofrezca reactivarla.
- **A decidir** antes de que alguna pantalla permita dar de baja a un paciente de mostrador.

### 2026-12-06 — ¿Cómo se corrige el correo de una ficha?

- **Hoy:** recepción escribe el correo en el alta por mostrador ([ADR 0007](../adr/0007-el-correo-del-paciente-es-obligatorio.md)), y cuando el paciente activa su cuenta web, ese correo pasa a ser el de la cuenta ([ADR 0008](../adr/0008-codigo-de-recepcion-para-la-cuenta-web.md)). La ventana del código lo muestra para confirmarlo con el paciente, pero si está mal escrito nadie lo puede corregir: `PUT /pacientes`, que usa el propio paciente, cambia el nombre, el teléfono y la dirección, pero no el correo, y recepción no edita fichas. Un correo mal escrito no impide entrar, pero si es el de otra persona, esa persona ya no podrá registrarse con él.
- **Opciones:** que recepción pueda corregir el correo de una ficha que todavía no tiene cuenta; o, con cuenta, cambiar el de la ficha y el de la cuenta a la vez, sin dejar dos cuentas con el mismo correo.
- **Conclusión:** recepción corrige el correo de una ficha que todavía no tiene cuenta web. Con cuenta no se cambia: habría que confirmar el correo nuevo, y MediApi no envía correos.
- **Resultado:** [ADR 0012](../adr/0012-recepcion-corrige-el-correo-sin-cuenta-web.md).

### Por debatir — ¿Un enlace por correo para activar la cuenta y para «Olvidé mi contraseña»?

- **Hoy:** el paciente de mostrador activa su cuenta web con un código que le da recepción en persona ([ADR 0008](../adr/0008-codigo-de-recepcion-para-la-cuenta-web.md)). Y no hay «Olvidé mi contraseña»: quien olvida la suya no tiene cómo recuperarla.
- **Idea:** con un servicio para enviar correos (algunos tienen planes gratuitos con límites), mandar un enlace de un solo uso al correo de la cuenta. Serviría para activar la cuenta sin pasar por recepción y para elegir una contraseña nueva.
- **Requisito:** que el correo sea el correcto. Si recepción lo escribió mal, el enlace le llegaría a otra persona; por eso, para activar la cuenta, hoy se eligió el código de recepción.
- **A decidir** cuando haga falta recuperar contraseñas.

### Por debatir — ¿Un usuario de MySQL para Flyway y otro para la aplicación?

- **Hoy:** el backend entra a MySQL con un solo usuario, `vollmed_app`, que solo tiene permisos sobre `vollmed_api` ([ADR 0009](../adr/0009-perfiles-dev-y-prod.md)). Puede leer y escribir datos, y también crear, cambiar y borrar tablas, porque Flyway aplica las migraciones al arrancar.
- **Idea:** en un servidor, que Flyway use un usuario con esos permisos (`spring.flyway.user` y `spring.flyway.password`) y la aplicación otro que solo lea y escriba datos. Así, quien lograra abusar de la aplicación no podría borrar tablas.
- **A decidir** antes de desplegar.

### 2026-12-10 — ¿El médico cancela desde su agenda?

- **Antes:** el backend dejaba al médico cancelar sus consultas, con «El médico canceló» como motivo, pero su agenda no tenía el botón ([ADR 0016](../adr/0016-el-paciente-cancela-desde-su-panel.md)). Si lo tuviera, la cita desaparecería de la lista del paciente sin ningún aviso, porque esa lista solo muestra las citas programadas y MediApi no envía correos. Por eso, el médico le pedía a recepción que cancelara, y recepción llamaba al paciente.
- **Opciones:** que el paciente vea también sus citas canceladas, con quién las canceló, lo que serviría también para las que cancela recepción; avisarle por correo, con un servicio de envío; o dejarlo como estaba.
- **Conclusión:** el médico solo cancela con un motivo escrito y con la autorización de la dirección de la clínica, para que quede el registro y se pueda verificar. Pide la cancelación desde su agenda, y un administrador la aprueba o la rechaza. Al aprobarla, la clínica llama al paciente.
- **Resultado:** [ADR 0021](../adr/0021-el-medico-pide-la-cancelacion.md). Que el paciente vea sus citas canceladas, y quién las canceló, queda para más adelante.

### Por debatir — ¿Quién corrige un nombre mal escrito?

- **Hoy:** el paciente ve su nombre en «Mi perfil», pero no lo cambia, porque va con el DNI ([ADR 0017](../adr/0017-el-paciente-ve-y-corrige-su-ficha.md)). Recepción corrige el correo de una ficha sin cuenta web ([ADR 0012](../adr/0012-recepcion-corrige-el-correo-sin-cuenta-web.md)), pero no el nombre. Si un nombre se registró mal, nadie lo corrige desde la app.
- **Idea:** que lo corrija recepción, con el DNI del paciente a la vista, como el correo.
- **A decidir** cuando aparezca el primer nombre mal escrito.

## Hallazgos

Los hallazgos que se vieron al armar el monorepo se confirmaron y ampliaron en la [revisión inicial](../revisiones/0001-revision-inicial.md) (ver SEC-06, BUG-08, BUG-09, CAL-02 y CAL-05). El seguimiento se hace ahí.

- [x] npm 12 bloqueaba por defecto el `postinstall` de `esbuild` (`allowScripts`). Ya no hay nada que aprobar: Vite 8 compila con Rolldown, y esbuild ya no se instala (`npm ls esbuild` sale vacío). El único paquete con script de instalación que queda en `package-lock.json` es `fsevents`, que solo se instala en macOS. Revisado en `chore/mantenimiento`.
- [x] Un error que ocurría fuera de los controladores, por ejemplo si la base de datos fallaba mientras `SecurityFilter` buscaba al usuario del token, se respondía 401 en vez del error real, y el frontend cerraba la sesión. El servidor reenvía ese error a `/error`, y esa ruta pedía sesión. Desde `fix/ruta-error`, la seguridad deja pasar ese reenvío, y `/error` responde con `detail`, como `TratadorDeErrores` (`RutaDeErrorTest`).
- [x] La lista de recepción no mostraba qué pacientes ya tienen cuenta web. El botón «Código web» salía en todos, y con uno que ya la tenía, el backend respondía «Este paciente ya tiene cuenta web: puede entrar con su correo». Desde `feat/cuenta-web-en-recepcion`, cada paciente de la página trae `tieneCuentaWeb` (`DatosListaPaciente`), que el backend busca con una sola consulta por página, y a quien ya tiene cuenta la lista le muestra «Tiene cuenta web» en vez del botón.
- [x] `npm audit` marcó como crítico a `cross-spawn` 7.0.6, que llega con eslint y solo se usa en desarrollo: tres avisos de finales de noviembre de 2026 (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh y GHSA-w3gc-668g-rf8f) por inyección de comandos o de argumentos en Windows. No llega al navegador de los usuarios, pero el proyecto se desarrolla en Windows. Desde `chore/cross-spawn`, el lockfile usa la 7.1.2, que eslint ya acepta (pide `^7.0.6`), y `npm audit` queda sin avisos.

## Pendientes

- [x] Subir la rama `chore/monorepo`, abrir el PR hacia `main` y fusionarlo (PR #6, con merge commit).
- [x] Archivar `Jvm124/Healthcare` en GitHub con un enlace a MediApi: su README avisa que el frontend sigue en MediApi, en `frontend/`, y el repositorio quedó archivado, solo para leer. Si hiciera falta, se desarchiva desde su página de *Settings*.
- [x] Revisar errores, mejoras y seguridad del backend y del frontend: [revisión inicial](../revisiones/0001-revision-inicial.md).
- [x] Corregir los hallazgos por fases (plan en la revisión). Las cuatro fases están hechas: la última corrección fue CAL-06.
- [x] Pruebas del backend: JUnit 5 y Mockito, y Testcontainers para las que usan MySQL.
- [x] Pruebas del frontend con Vitest y Testing Library: `npm test`, también en el CI (`chore/pruebas-frontend`). Las primeras prueban los mensajes de error, la regla de las contraseñas, la ventana para corregir el correo y la lista de recepción, con el backend simulado. Cómo se ve una pantalla todavía se mira en un navegador.
- [x] `docker-compose.yml` en la raíz (MySQL + backend + frontend): desde `chore/docker-compose`, `docker compose up --build` levanta MySQL, el backend con el perfil `prod` y el frontend con nginx, que pasa al backend lo que llega a `/api/` ([ADR 0014](../adr/0014-docker-compose-con-nginx.md)). Solo se abre el puerto 8088 de esta PC, y todo lo que crea empieza con `mediapi`, así que no toca los contenedores ni las bases de otros proyectos.
- [ ] Probar `docker compose up --build` de punta a punta: entrar con cada rol, reservar una cita y ver que los datos siguen después de `docker compose down` y de arrancarlo otra vez. `docker compose config` lo valida, y la CSP de nginx se probó con un servidor de Node que envía las mismas cabeceras, pero Docker todavía no se arrancó.
- [x] CI con GitHub Actions ([PR #17](https://github.com/Jvm124/MediApi/pull/17)): en cada PR y en cada cambio que llega a `main`, prueba el backend y pasa el lint y el build del frontend. El ruleset de `main` exige sus dos checks, «Backend (pruebas)» y «Frontend (build)».
- [x] Filtrar el CI por carpeta, para no probar el backend cuando solo cambia el frontend, y al revés (`chore/ci-por-carpeta`). Un job nuevo, «Qué cambió», mira qué carpetas cambian, y «Backend (pruebas)» y «Frontend (build)» se saltan con un `if` si la suya no cambió: un job que se salta cuenta como aprobado. Si cambia un workflow, o si «Qué cambió» falla, se prueba todo. No sirve filtrar todo el workflow con `paths`: si no se ejecuta, sus checks quedan pendientes y GitHub no deja fusionar el PR.
- [x] Instalar GitHub CLI (`gh`) para trabajar los PRs desde la terminal.
- [ ] Términos y condiciones, y política de privacidad, antes de usar la app con pacientes reales: la app guarda datos personales y de salud, que en Perú protegen la Ley 29733 de Protección de Datos Personales y su reglamento (Decreto Supremo 016-2024-JUS). Desde `feat/terminos-y-privacidad`, `/terms` tiene un borrador de los dos, que avisa que es un borrador y lleva entre corchetes los datos que faltan (CAL-05 en la [revisión inicial](../revisiones/0001-revision-inicial.md)). Falta:
  - Que lo revise un abogado, y completar los datos de la clínica: razón social, RUC, dirección, teléfono, un correo para los temas de privacidad y dónde está el Libro de Reclamaciones.
  - Designar al oficial de protección de datos personales, que el reglamento pide a quien trata datos sensibles, como los de salud, e inscribir el banco de datos de pacientes en el Registro Nacional de Protección de Datos Personales.
  - Decidir si la casilla del registro basta como consentimiento para los datos de salud, que la ley pide por escrito, y cómo queda el consentimiento de quien se registra en recepción.
  - Decidir cómo se registra a un menor de edad, cuánto tiempo se guardan los datos y en qué proveedor van los servidores: si están fuera del Perú, los datos salen del país, y la política tiene que decirlo.
  - Servir la letra Inter desde el propio servidor: hoy se descarga de Google Fonts, y Google recibe la IP de cada visitante.
  - Cuando esté aprobado, quitar el aviso de borrador (y su prueba, `TermsPage.test.tsx`) y enlazar la página desde el pie de página.
- [x] Al desplegar, que el servidor que entregue el frontend envíe las cabeceras de seguridad: `Content-Security-Policy`, con `script-src 'self'` contra el XSS ([ADR 0010](../adr/0010-el-token-sigue-en-sessionstorage.md)) y `frame-ancestors` contra el clickjacking, y `X-Content-Type-Options: nosniff`. Tienen que ser cabeceras: `frame-ancestors` y `X-Content-Type-Options` no sirven como metas en `index.html`, y las que había se quitaron con CAL-05. Desde `chore/docker-compose`, las envía el nginx de Docker (`frontend/nginx.conf`), junto con `Referrer-Policy` y `Permissions-Policy`, y Zod valida sin `eval` para no chocar con la CSP ([ADR 0014](../adr/0014-docker-compose-con-nginx.md)). Si el frontend se entrega con otro servidor, hay que llevarle esas cabeceras.
