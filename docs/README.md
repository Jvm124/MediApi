# Documentación de MediApi

Aquí queda registrado qué decidimos, qué falló y cómo se arregló, y qué ideas siguen en evaluación. La idea es que cualquiera que llegue al proyecto, incluyéndote a ti dentro de unos meses, entienda por qué cada cosa es como es.

| Carpeta | Para qué sirve |
|---|---|
| [`adr/`](adr/) | **Decisiones de arquitectura** (ADR, *Architecture Decision Record*): qué decidimos, por qué y qué alternativas descartamos. |
| [`problemas/`](problemas/) | **Problemas resueltos**: el síntoma (con captura), la causa y la solución paso a paso. |
| [`ideas/`](ideas/) | **Ideas y debates**: temas que conversamos, pendientes y hallazgos que todavía no son decisiones. |
| [`revisiones/`](revisiones/) | **Revisiones de código**: hallazgos de seguridad, errores y mejoras, priorizados y con su plan de corrección. |
| [`img/`](img/) | Capturas que usan los documentos. |

## Cómo agregar un documento

1. Copia la plantilla de la carpeta (`0000-plantilla.md`) y ponle el número que sigue: `0002-...md`, `0003-...md`.
2. Guarda las capturas en `img/` con el prefijo del documento, por ejemplo `problemas-0002-error-login.png`, y enlázalas así: `![Error al iniciar sesión](../img/problemas-0002-error-login.png)`.
3. Agrega el documento al índice de abajo.

## Índice

### Decisiones

- [0001 — Monorepo para backend y frontend](adr/0001-monorepo.md)
- [0002 — Crear el administrador inicial con variables de entorno](adr/0002-admin-inicial-por-variables-de-entorno.md)
- [0003 — Leer las credenciales locales del backend desde `backend/.env`](adr/0003-credenciales-locales-en-env.md)
- [0004 — Vaciar la migración V5 y reparar su checksum](adr/0004-vaciar-v5-y-reparar-su-checksum.md)
- [0005 — Limitar los intentos fallidos de login en memoria](adr/0005-limite-de-intentos-de-login.md)
- [0006 — La ficha del médico o del paciente sigue a su cuenta](adr/0006-la-ficha-sigue-a-la-cuenta.md)
- [0007 — El correo del paciente es obligatorio, también en el alta por mostrador](adr/0007-el-correo-del-paciente-es-obligatorio.md)
- [0008 — El paciente de mostrador activa su cuenta web con un código de recepción](adr/0008-codigo-de-recepcion-para-la-cuenta-web.md)
- [0009 — Perfiles `dev` y `prod`, con `dev` por defecto](adr/0009-perfiles-dev-y-prod.md)
- [0010 — El token de la sesión sigue en `sessionStorage`](adr/0010-el-token-sigue-en-sessionstorage.md)
- [0011 — Las consultas futuras de quien se suspende o se da de baja se cancelan solas](adr/0011-las-consultas-de-quien-se-da-de-baja-se-cancelan.md)
- [0012 — Recepción corrige el correo de un paciente que todavía no tiene cuenta web](adr/0012-recepcion-corrige-el-correo-sin-cuenta-web.md)
- [0013 — Tailwind CSS 4, y los navegadores que admite la app](adr/0013-tailwind-4.md)
- [0014 — MediApi entero con Docker, detrás de nginx](adr/0014-docker-compose-con-nginx.md)
- [0015 — Las consultas duran una hora, empiezan en punto y se reservan hasta 90 días antes](adr/0015-consultas-de-una-hora-y-agenda-de-90-dias.md)
- [0016 — El paciente cancela desde su panel, y el motivo depende de quién cancela](adr/0016-el-paciente-cancela-desde-su-panel.md)
- [0017 — El paciente ve su ficha y corrige su teléfono y su dirección](adr/0017-el-paciente-ve-y-corrige-su-ficha.md)
- [0018 — Recepción busca pacientes por nombre o DNI](adr/0018-recepcion-busca-pacientes-por-nombre-o-dni.md)
- [0019 — La fecha de nacimiento del paciente](adr/0019-fecha-de-nacimiento-del-paciente.md)
- [0020 — «No asistió» y la agenda del médico por días](adr/0020-no-asistio-y-la-agenda-del-medico.md)
- [0021 — El médico pide la cancelación, y la aprueba un administrador](adr/0021-el-medico-pide-la-cancelacion.md)
- [0022 — El administrador corrige los datos de un médico](adr/0022-el-administrador-edita-un-medico.md)
- [0023 — Las páginas del API, con el formato estable de Spring Data](adr/0023-las-paginas-con-el-formato-de-spring-data.md)
- [0024 — La portada no aparenta una clínica real](adr/0024-la-portada-no-aparenta-una-clinica-real.md)

### Problemas resueltos

- [0001 — IntelliJ no reconoce el SDK de Java](problemas/0001-sdk-java-intellij.md)
- [0002 — No se puede borrar la carpeta vieja del backend](problemas/0002-carpeta-vieja-bloqueada.md)
- [0003 — IntelliJ muestra el módulo como `backend [api]`](problemas/0003-intellij-muestra-api.md)

### Revisiones

- [0001 — Revisión inicial: seguridad, errores y mejoras](revisiones/0001-revision-inicial.md)

### Ideas y debates

- [Registro de ideas y debates](ideas/ideas-y-debates.md)
