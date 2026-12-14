package com.voll.api.controller;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.paciente.CodigoDeActivacionInvalidoException;
import com.voll.api.domain.paciente.DatosActivarCuenta;
import com.voll.api.domain.paciente.DatosCodigoDeActivacion;
import com.voll.api.domain.paciente.DatosCuentaActivada;
import com.voll.api.domain.paciente.DatosDetallePaciente;
import com.voll.api.domain.paciente.DatosListaPaciente;
import com.voll.api.domain.paciente.PacienteService;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.domain.usuario.UsuarioRepository;
import com.voll.api.infra.reloj.RelojDePrueba;
import com.voll.api.infra.security.CorsConfig;
import com.voll.api.infra.security.LimiteDeIntentosDeLogin;
import com.voll.api.infra.security.SecurityConfigurations;
import com.voll.api.infra.security.TokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Prueba que el alta por mostrador (POST /pacientes/registro-staff) exige el correo, como la tabla pacientes
 * (V2: email NOT NULL UNIQUE) y el registro web. Así se decidió en
 * docs/adr/0007-el-correo-del-paciente-es-obligatorio.md, y cierra la duda que dejó BUG-04 en
 * docs/revisiones/0001-revision-inicial.md. Usa la seguridad real (SecurityConfigurations, SecurityFilter,
 * TokenService y los @PreAuthorize del controlador); solo se simulan la base de datos (UsuarioRepository) y
 * PacienteService. También prueba que la lista de pacientes (GET /pacientes) entiende el orden que pide el
 * frontend desde BUG-07 y la búsqueda de recepción (?buscar=, docs/adr/0018), y que solo recepción y los
 * administradores generan el código con el que un paciente de mostrador activa su cuenta web
 * (POST /pacientes/{id}/codigo-activacion, BUG-11). El paciente la activa sin
 * iniciar sesión (POST /pacientes/activar-cuenta), y sus códigos equivocados cuentan en el límite de intentos del
 * login (LimiteDeIntentosDeLogin, SEC-04), que aquí también es el real. Y que solo recepción y los administradores
 * corrigen el correo de un paciente (PUT /pacientes/{id}/correo, docs/adr/0012). Por último, que /pacientes/me es
 * solo del paciente: ahí ve su ficha y corrige su teléfono y su dirección (docs/adr/0017).
 */
@WebMvcTest(controllers = PacienteController.class,
        properties = "api.security.token.secret=secreto-solo-para-pruebas-de-32-bytes-o-mas")
@Import({SecurityConfigurations.class, CorsConfig.class, TokenService.class, LimiteDeIntentosDeLogin.class})
class PacienteControllerTest {

    private static final String CORREO = "usuario@ejemplo.com";
    private static final String CORREO_PACIENTE = "paciente@ejemplo.com";
    private static final String DNI = "12345678";
    private static final String OTRO_DNI = "87654321";
    private static final String CONTRASENIA = "Clave-de-prueba-1";
    private static final String CODIGO_INVALIDO = "El DNI o el código no son válidos, o el código ya venció";
    private static final String DEMASIADOS_INTENTOS =
            "Demasiados intentos fallidos. Vuelve a intentarlo en 15 minutos.";

    @TestConfiguration(proxyBeanMethods = false)
    static class Configuracion {

        // El límite de intentos usa este reloj, que solo avanza cuando la prueba lo pide.
        @Bean
        RelojDePrueba reloj() {
            return new RelojDePrueba(Instant.parse("2026-12-05T15:00:00Z"));
        }
    }

    @Autowired
    private MockMvc mvc;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private RelojDePrueba reloj;

    @MockitoBean
    private UsuarioRepository usuarioRepository;

    @MockitoBean
    private PacienteService pacienteService;

    // Spring reutiliza el mismo contexto, y con él los contadores del límite de intentos, en todas las pruebas de esta
    // clase. Adelantar una hora deja atrás los fallos de las pruebas anteriores.
    @BeforeEach
    void dejarAtrasLosFallosDeOtrasPruebas() {
        reloj.avanzar(Duration.ofHours(1));
    }

    // Sin correo, o con uno vacío o en blanco, el alta se frena en la validación: 400 con el error en el campo
    // email, y PacienteService ni se entera. Con "   " también falla @Email, así que llegan dos errores de email.
    @ParameterizedTest(name = "email = [{0}]")
    @NullAndEmptySource
    @ValueSource(strings = "   ")
    @DisplayName("Sin correo no hay alta por mostrador: responde 400 con el error en email")
    void sinCorreoNoHayAlta(String email) throws Exception {
        mvc.perform(post("/pacientes/registro-staff")
                        .header("Authorization", tokenDe(Rol.RECEPCIONISTA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(altaCon(email)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isNotEmpty())
                .andExpect(jsonPath("$.errores[*].campo", everyItem(is("email"))));

        verifyNoInteractions(pacienteService);
    }

    @Test
    @DisplayName("Con un correo válido, recepción da de alta al paciente: responde 201")
    void conCorreoHayAlta() throws Exception {
        when(pacienteService.registrarPorStaff(any())).thenReturn(new DatosDetallePaciente(
                5L, "Paciente De Prueba", CORREO_PACIENTE, "987654321", "12345678", null, null));

        mvc.perform(post("/pacientes/registro-staff")
                        .header("Authorization", tokenDe(Rol.RECEPCIONISTA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(altaCon(CORREO_PACIENTE)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(5));

        // La fecha llega como AAAA-MM-DD y el servicio la recibe como LocalDate.
        verify(pacienteService).registrarPorStaff(argThat(datos -> CORREO_PACIENTE.equals(datos.email())
                && LocalDate.of(1990, 3, 12).equals(datos.fechaNacimiento())));
    }

    // La fecha de nacimiento es obligatoria, desde 1900 hasta hoy (docs/adr/0019). Sin ella, o fuera de ese rango, el
    // alta se frena en la validación, y PacienteService ni se entera.
    @ParameterizedTest(name = "fechaNacimiento = [{0}]")
    @NullSource
    @ValueSource(strings = {"1899-12-31", "2999-01-01"})
    @DisplayName("Sin una fecha de nacimiento válida no hay alta por mostrador: responde 400 con el error en el campo")
    void sinFechaDeNacimientoNoHayAlta(String fecha) throws Exception {
        mvc.perform(post("/pacientes/registro-staff")
                        .header("Authorization", tokenDe(Rol.RECEPCIONISTA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(alta(CORREO_PACIENTE, fecha)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isNotEmpty())
                .andExpect(jsonPath("$.errores[*].campo", everyItem(is("fechaNacimiento"))));

        verifyNoInteractions(pacienteService);
    }

    // El calendario del navegador manda AAAA-MM-DD. Otra forma de escribirla no se adivina: 400.
    @Test
    @DisplayName("Con la fecha de nacimiento escrita de otra forma no hay alta por mostrador: responde 400")
    void fechaDeNacimientoConOtroFormato() throws Exception {
        mvc.perform(post("/pacientes/registro-staff")
                        .header("Authorization", tokenDe(Rol.RECEPCIONISTA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(alta(CORREO_PACIENTE, "12/03/1990")))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(pacienteService);
    }

    // El registro web (POST /pacientes, sin sesión) también pide la fecha de nacimiento, con la misma regla.
    @Test
    @DisplayName("Con una fecha de nacimiento válida, el registro web la lleva al servicio: responde 201")
    void elRegistroWebLlevaLaFecha() throws Exception {
        when(pacienteService.registrar(any())).thenReturn(new DatosDetallePaciente(
                5L, "Paciente De Prueba", CORREO_PACIENTE, "987654321", "12345678", LocalDate.of(1990, 3, 12), null));

        registroWeb("1990-03-12")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fechaNacimiento").value("1990-03-12"));

        verify(pacienteService).registrar(
                argThat(datos -> LocalDate.of(1990, 3, 12).equals(datos.fechaNacimiento())));
    }

    @ParameterizedTest(name = "fechaNacimiento = [{0}]")
    @NullSource
    @ValueSource(strings = {"1899-12-31", "2999-01-01"})
    @DisplayName("Sin una fecha de nacimiento válida no hay registro web: responde 400 con el error en el campo")
    void elRegistroWebPideLaFecha(String fecha) throws Exception {
        registroWeb(fecha)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isNotEmpty())
                .andExpect(jsonPath("$.errores[*].campo", everyItem(is("fechaNacimiento"))));

        verifyNoInteractions(pacienteService);
    }

    // Como en la lista de médicos (BUG-07): recepción pide los pacientes con sort=nombre,id, por nombre y, si dos
    // se llaman igual, por id. Spring lo tiene que entender como dos órdenes, en lugar del nombre que pone
    // @PageableDefault.
    @Test
    @DisplayName("sort=nombre,id llega al servicio como dos órdenes: por nombre y luego por id")
    void listaPorNombreYLuegoPorId() throws Exception {
        when(pacienteService.listar(any(), any())).thenReturn(Page.empty());

        mvc.perform(get("/pacientes")
                        .param("page", "1")
                        .param("size", "10")
                        .param("sort", "nombre,id")
                        .header("Authorization", tokenDe(Rol.RECEPCIONISTA)))
                .andExpect(status().isOk());

        verify(pacienteService).listar(null, PageRequest.of(1, 10, Sort.by("nombre", "id")));
    }

    // La búsqueda de recepción (docs/adr/0018): el texto llega al servicio tal cual, con la página, y es el servicio
    // el que decide si busca un DNI o un nombre. Cada paciente de la lista trae su DNI.
    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"RECEPCIONISTA", "ADMINISTRADOR"})
    @DisplayName("Recepción y los administradores buscan con ?buscar=: llega al servicio con la página")
    void laBusquedaLlegaAlServicio(Rol rol) throws Exception {
        when(pacienteService.listar(any(), any())).thenReturn(new PageImpl<>(List.of(
                new DatosListaPaciente(5L, "Luis Pérez", DNI, CORREO_PACIENTE, "987654321", false))));

        mvc.perform(get("/pacientes")
                        .param("buscar", "pere")
                        .param("sort", "nombre,id")
                        .header("Authorization", tokenDe(rol)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].nombre").value("Luis Pérez"))
                .andExpect(jsonPath("$.content[0].documento").value(DNI));

        verify(pacienteService).listar("pere", PageRequest.of(0, 10, Sort.by("nombre", "id")));
    }

    // Las páginas salen con el formato estable de Spring Data (PagedModel, docs/adr/0023): la lista va en content, y
    // el tamaño, el número y los totales, aparte, en page. El frontend lee page.totalElements y page.totalPages.
    @Test
    @DisplayName("La lista sale como PagedModel: content y, aparte, page con el tamaño, el número y los totales")
    void laListaSaleComoPagedModel() throws Exception {
        var luis = new DatosListaPaciente(5L, "Luis Pérez", DNI, CORREO_PACIENTE, "987654321", false);
        when(pacienteService.listar(any(), any())).thenReturn(new PageImpl<>(List.of(luis), PageRequest.of(1, 10), 11));

        mvc.perform(get("/pacientes")
                        .param("page", "1")
                        .header("Authorization", tokenDe(Rol.RECEPCIONISTA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].nombre").value("Luis Pérez"))
                .andExpect(jsonPath("$.page.size").value(10))
                .andExpect(jsonPath("$.page.number").value(1))
                .andExpect(jsonPath("$.page.totalElements").value(11))
                .andExpect(jsonPath("$.page.totalPages").value(2))
                .andExpect(jsonPath("$.totalElements").doesNotExist())
                .andExpect(jsonPath("$.pageable").doesNotExist());
    }

    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"PACIENTE", "MEDICO"})
    @DisplayName("Un paciente o un médico no ven la lista de pacientes ni buscan en ella: responde 403")
    void otrosRolesNoBuscanPacientes(Rol rol) throws Exception {
        mvc.perform(get("/pacientes")
                        .param("buscar", "pere")
                        .header("Authorization", tokenDe(rol)))
                .andExpect(status().isForbidden());

        verifyNoInteractions(pacienteService);
    }

    // ----- El código para activar la cuenta web (BUG-11) -----

    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"RECEPCIONISTA", "ADMINISTRADOR"})
    @DisplayName("Recepción y los administradores generan el código de un paciente: responde 200 con el código")
    void recepcionGeneraElCodigo(Rol rol) throws Exception {
        when(pacienteService.generarCodigoDeActivacion(5L)).thenReturn(new DatosCodigoDeActivacion(
                "K7MX-3QPA", CORREO_PACIENTE, LocalDateTime.of(2026, 12, 12, 10, 0)));

        mvc.perform(post("/pacientes/5/codigo-activacion")
                        .header("Authorization", tokenDe(rol)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.codigo").value("K7MX-3QPA"))
                .andExpect(jsonPath("$.correo").value(CORREO_PACIENTE))
                .andExpect(jsonPath("$.vence").value("2026-12-12T10:00:00"));
    }

    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"PACIENTE", "MEDICO"})
    @DisplayName("Un paciente o un médico no pueden generar códigos: responde 403")
    void otrosRolesNoGeneranCodigos(Rol rol) throws Exception {
        mvc.perform(post("/pacientes/5/codigo-activacion")
                        .header("Authorization", tokenDe(rol)))
                .andExpect(status().isForbidden());

        verifyNoInteractions(pacienteService);
    }

    @Test
    @DisplayName("Sin iniciar sesión no se puede generar un código: responde 401")
    void sinSesionNoHayCodigo() throws Exception {
        mvc.perform(post("/pacientes/5/codigo-activacion"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(pacienteService);
    }

    // ----- Corregir el correo de un paciente sin cuenta web (docs/adr/0012) -----

    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"RECEPCIONISTA", "ADMINISTRADOR"})
    @DisplayName("Recepción y los administradores corrigen el correo de un paciente: responde 200 con la ficha")
    void recepcionCorrigeElCorreo(Rol rol) throws Exception {
        when(pacienteService.corregirCorreo(eq(5L), any())).thenReturn(new DatosDetallePaciente(
                5L, "Paciente De Prueba", CORREO_PACIENTE, "987654321", DNI, null, null));

        corregirCorreo(tokenDe(rol), CORREO_PACIENTE)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(CORREO_PACIENTE));

        verify(pacienteService).corregirCorreo(eq(5L), argThat(datos -> CORREO_PACIENTE.equals(datos.email())));
    }

    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"PACIENTE", "MEDICO"})
    @DisplayName("Un paciente o un médico no corrigen el correo de una ficha: responde 403")
    void otrosRolesNoCorrigenCorreos(Rol rol) throws Exception {
        corregirCorreo(tokenDe(rol), CORREO_PACIENTE)
                .andExpect(status().isForbidden());

        verifyNoInteractions(pacienteService);
    }

    // Como en el alta por mostrador: sin correo, en blanco o sin la forma de un correo, la petición se frena en la
    // validación, y PacienteService ni se entera.
    @ParameterizedTest(name = "email = [{0}]")
    @NullAndEmptySource
    @ValueSource(strings = {"   ", "sin-arroba"})
    @DisplayName("Sin un correo válido no se corrige nada: responde 400 con el error en email")
    void sinCorreoValidoNoSeCorrige(String email) throws Exception {
        corregirCorreo(tokenDe(Rol.RECEPCIONISTA), email)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isNotEmpty())
                .andExpect(jsonPath("$.errores[*].campo", everyItem(is("email"))));

        verifyNoInteractions(pacienteService);
    }

    // ----- Activar la cuenta web con el código (BUG-11) -----
    // Ninguna de estas peticiones lleva token: el paciente todavía no tiene cuenta.

    @Test
    @DisplayName("Sin iniciar sesión, el paciente activa su cuenta con el código: responde 200 con su correo")
    void activaSuCuentaSinSesion() throws Exception {
        when(pacienteService.activarCuenta(any())).thenReturn(new DatosCuentaActivada(CORREO_PACIENTE));

        activarCuenta(DNI, "K7MX-3QPA", CONTRASENIA)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correo").value(CORREO_PACIENTE));

        verify(pacienteService).activarCuenta(new DatosActivarCuenta(DNI, "K7MX-3QPA", CONTRASENIA));
    }

    @Test
    @DisplayName("Con una contraseña débil no se activa la cuenta: responde 400 con el error en contrasenia")
    void contraseniaDebil() throws Exception {
        activarCuenta(DNI, "K7MX-3QPA", "corta")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isNotEmpty())
                .andExpect(jsonPath("$.errores[*].campo", everyItem(is("contrasenia"))));

        verifyNoInteractions(pacienteService);
    }

    @Test
    @DisplayName("Tras 5 códigos equivocados con un DNI, el sexto intento responde 429 sin llegar al servicio")
    void cincoCodigosEquivocados() throws Exception {
        fallarCincoVeces(DNI);

        // Ni con el código correcto: el límite responde antes de mirarlo.
        activarCuenta(DNI, "K7MX-3QPA", CONTRASENIA)
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string(HttpHeaders.RETRY_AFTER, "900"))
                .andExpect(jsonPath("$.detail").value(DEMASIADOS_INTENTOS));
        verify(pacienteService, times(5)).activarCuenta(any());
    }

    @Test
    @DisplayName("El bloqueo es por DNI: tras 5 códigos equivocados con un DNI, otro DNI todavía puede intentarlo")
    void elBloqueoEsPorDni() throws Exception {
        fallarCincoVeces(DNI);

        // Llega al servicio, que también rechaza su código, pero no responde 429.
        activarCuenta(OTRO_DNI, "K7MX-3QPA", CONTRASENIA)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(CODIGO_INVALIDO));
        verify(pacienteService, times(6)).activarCuenta(any());
    }

    @Test
    @DisplayName("Los otros errores, como una ficha dada de baja, no cuentan como intentos fallidos")
    void otrosErroresNoCuentan() throws Exception {
        var fichaDeBaja = new ValidacionException("Tu ficha está suspendida o dada de baja: consulta en recepción");
        when(pacienteService.activarCuenta(any())).thenThrow(fichaDeBaja);

        // Seis veces, una más que el límite, y ninguna responde 429.
        for (int i = 0; i < 6; i++) {
            activarCuenta(DNI, "K7MX-3QPA", CONTRASENIA)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value(fichaDeBaja.getMessage()));
        }
        verify(pacienteService, times(6)).activarCuenta(any());
    }

    // ----- «Mi perfil»: el paciente ve y corrige su ficha (docs/adr/0017) -----

    @Test
    @DisplayName("El paciente ve su ficha en /pacientes/me: responde 200 con la ficha de su cuenta")
    void elPacienteVeSuFicha() throws Exception {
        when(pacienteService.miPerfil(any())).thenReturn(new DatosDetallePaciente(
                5L, "Paciente De Prueba", CORREO_PACIENTE, "987654321", DNI, LocalDate.of(1990, 3, 12), null));

        mvc.perform(get("/pacientes/me")
                        .header("Authorization", tokenDe(Rol.PACIENTE)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Paciente De Prueba"))
                .andExpect(jsonPath("$.documento").value(DNI))
                // La fecha sale como la lee el frontend: AAAA-MM-DD (docs/adr/0019).
                .andExpect(jsonPath("$.fechaNacimiento").value("1990-03-12"));

        // El servicio recibe la cuenta de la sesión: de ella saca de quién es la ficha.
        verify(pacienteService).miPerfil(argThat(usuario -> CORREO.equals(usuario.getCorreo())));
    }

    @Test
    @DisplayName("El paciente corrige su teléfono y su dirección en /pacientes/me: responde 200 con la ficha")
    void elPacienteCorrigeSuPerfil() throws Exception {
        when(pacienteService.actualizarPerfil(any(), any())).thenReturn(new DatosDetallePaciente(
                5L, "Paciente De Prueba", CORREO_PACIENTE, "912345678", DNI, null, null));

        actualizarPerfil(tokenDe(Rol.PACIENTE), perfilCon("912345678", "Av. Arequipa"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telefono").value("912345678"));

        verify(pacienteService).actualizarPerfil(
                argThat(datos -> "912345678".equals(datos.telefono()) && "Lima".equals(datos.direccion().ciudad())),
                argThat(usuario -> CORREO.equals(usuario.getCorreo())));
    }

    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"MEDICO", "RECEPCIONISTA", "ADMINISTRADOR"})
    @DisplayName("/pacientes/me es solo del paciente: con otro rol, verlo o corregirlo responde 403")
    void meEsSoloDelPaciente(Rol rol) throws Exception {
        var token = tokenDe(rol);

        mvc.perform(get("/pacientes/me")
                        .header("Authorization", token))
                .andExpect(status().isForbidden());
        actualizarPerfil(token, perfilCon("912345678", "Av. Arequipa"))
                .andExpect(status().isForbidden());

        verifyNoInteractions(pacienteService);
    }

    @Test
    @DisplayName("Sin iniciar sesión no se ve ni se corrige ningún perfil: responde 401")
    void sinSesionNoHayPerfil() throws Exception {
        mvc.perform(get("/pacientes/me"))
                .andExpect(status().isUnauthorized());
        actualizarPerfil(null, perfilCon("912345678", "Av. Arequipa"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(pacienteService);
    }

    // El teléfono, como en el registro: 9 dígitos, y el primero es 9.
    @ParameterizedTest(name = "telefono = [{0}]")
    @ValueSource(strings = {"87654321", "887654321", "9876543210", "98765432a"})
    @DisplayName("Con un teléfono mal escrito no se corrige nada: responde 400 con el error en telefono")
    void telefonoMalEscrito(String telefono) throws Exception {
        actualizarPerfil(tokenDe(Rol.PACIENTE), perfilCon(telefono, "Av. Arequipa"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isNotEmpty())
                .andExpect(jsonPath("$.errores[*].campo", everyItem(is("telefono"))));

        verifyNoInteractions(pacienteService);
    }

    @Test
    @DisplayName("Con la calle en blanco no se corrige nada: responde 400 con el error en direccion.calle")
    void calleEnBlanco() throws Exception {
        actualizarPerfil(tokenDe(Rol.PACIENTE), perfilCon("912345678", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isNotEmpty())
                .andExpect(jsonPath("$.errores[*].campo", everyItem(is("direccion.calle"))));

        verifyNoInteractions(pacienteService);
    }

    // ----- La fecha de nacimiento que completa quien se registró antes de que se pidiera (docs/adr/0019) -----

    @Test
    @DisplayName("El paciente completa su fecha de nacimiento: responde 200 con la ficha")
    void elPacienteCompletaSuFechaDeNacimiento() throws Exception {
        when(pacienteService.completarFechaDeNacimiento(any(), any())).thenReturn(new DatosDetallePaciente(
                5L, "Paciente De Prueba", CORREO_PACIENTE, "987654321", DNI, LocalDate.of(1990, 3, 12), null));

        completarFechaDeNacimiento(tokenDe(Rol.PACIENTE), "1990-03-12")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fechaNacimiento").value("1990-03-12"));

        verify(pacienteService).completarFechaDeNacimiento(
                argThat(datos -> LocalDate.of(1990, 3, 12).equals(datos.fechaNacimiento())),
                argThat(usuario -> CORREO.equals(usuario.getCorreo())));
    }

    @ParameterizedTest(name = "fechaNacimiento = [{0}]")
    @NullSource
    @ValueSource(strings = {"1899-12-31", "2999-01-01"})
    @DisplayName("Con una fecha de nacimiento fuera de rango no se completa: responde 400 con el error en el campo")
    void fechaDeNacimientoFueraDeRango(String fecha) throws Exception {
        completarFechaDeNacimiento(tokenDe(Rol.PACIENTE), fecha)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isNotEmpty())
                .andExpect(jsonPath("$.errores[*].campo", everyItem(is("fechaNacimiento"))));

        verifyNoInteractions(pacienteService);
    }

    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"MEDICO", "RECEPCIONISTA", "ADMINISTRADOR"})
    @DisplayName("Solo el paciente completa su fecha de nacimiento: con otro rol responde 403, y sin sesión, 401")
    void soloElPacienteCompletaSuFechaDeNacimiento(Rol rol) throws Exception {
        completarFechaDeNacimiento(tokenDe(rol), "1990-03-12")
                .andExpect(status().isForbidden());
        completarFechaDeNacimiento(null, "1990-03-12")
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(pacienteService);
    }

    // Un alta por mostrador con datos de ejemplo, que solo cambia en el correo (null va como null en el JSON).
    private static String altaCon(String email) {
        return alta(email, "1990-03-12");
    }

    // La misma alta, con ese correo y esa fecha de nacimiento (null va como null en el JSON).
    private static String alta(String email, String fechaNacimiento) {
        var correo = email == null ? "null" : "\"" + email + "\"";
        var fecha = fechaNacimiento == null ? "null" : "\"" + fechaNacimiento + "\"";
        return """
                {
                  "nombre": "Paciente De Prueba",
                  "telefono": "987654321",
                  "documento": "12345678",
                  "fechaNacimiento": %s,
                  "email": %s,
                  "direccion": {
                    "calle": "Calle de Prueba",
                    "numero": "123",
                    "barrio": "Centro",
                    "ciudad": "Lima",
                    "codigo_postal": "15001",
                    "estado": "Lima"
                  }
                }
                """.formatted(fecha, correo);
    }

    // POST /pacientes sin token, como el registro web: los datos del alta, con contraseña y esa fecha de nacimiento.
    private ResultActions registroWeb(String fechaNacimiento) throws Exception {
        var fecha = fechaNacimiento == null ? "null" : "\"" + fechaNacimiento + "\"";
        return mvc.perform(post("/pacientes")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                          "nombre": "Paciente De Prueba",
                          "email": "%s",
                          "telefono": "987654321",
                          "documento": "12345678",
                          "fechaNacimiento": %s,
                          "direccion": {
                            "calle": "Calle de Prueba",
                            "numero": "123",
                            "barrio": "Centro",
                            "ciudad": "Lima",
                            "codigo_postal": "15001",
                            "estado": "Lima"
                          },
                          "contrasenia": "%s"
                        }
                        """.formatted(CORREO_PACIENTE, fecha, CONTRASENIA)));
    }

    // PUT /pacientes/5/correo con ese token y ese correo (null va como null en el JSON).
    private ResultActions corregirCorreo(String token, String email) throws Exception {
        var correo = email == null ? "null" : "\"" + email + "\"";
        return mvc.perform(put("/pacientes/5/correo")
                .header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email": %s}
                        """.formatted(correo)));
    }

    // Lo que envía «Mi perfil»: el teléfono y la dirección completa, que aquí solo cambia en la calle.
    private static String perfilCon(String telefono, String calle) {
        return """
                {
                  "telefono": "%s",
                  "direccion": {
                    "calle": "%s",
                    "numero": "1200",
                    "complemento": "",
                    "barrio": "Miraflores",
                    "ciudad": "Lima",
                    "codigo_postal": "15074",
                    "estado": "Lima"
                  }
                }
                """.formatted(telefono, calle);
    }

    // PUT /pacientes/me con ese cuerpo, y con ese token si no es null.
    private ResultActions actualizarPerfil(String token, String cuerpo) throws Exception {
        var peticion = put("/pacientes/me")
                .contentType(MediaType.APPLICATION_JSON)
                .content(cuerpo);
        if (token != null) {
            peticion.header("Authorization", token);
        }
        return mvc.perform(peticion);
    }

    // PUT /pacientes/me/fecha-nacimiento con esa fecha (null va como null en el JSON), y con ese token si no es null.
    private ResultActions completarFechaDeNacimiento(String token, String fechaNacimiento) throws Exception {
        var fecha = fechaNacimiento == null ? "null" : "\"" + fechaNacimiento + "\"";
        var peticion = put("/pacientes/me/fecha-nacimiento")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"fechaNacimiento": %s}
                        """.formatted(fecha));
        if (token != null) {
            peticion.header("Authorization", token);
        }
        return mvc.perform(peticion);
    }

    // Cinco intentos con un código equivocado y ese DNI. El servicio simulado rechaza todos los códigos.
    private void fallarCincoVeces(String documento) throws Exception {
        when(pacienteService.activarCuenta(any())).thenThrow(new CodigoDeActivacionInvalidoException());
        for (int i = 0; i < 5; i++) {
            activarCuenta(documento, "ABCD-EFGH", CONTRASENIA)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value(CODIGO_INVALIDO));
        }
    }

    // POST /pacientes/activar-cuenta sin token, como lo enviará la página para activar la cuenta.
    private ResultActions activarCuenta(String documento, String codigo, String contrasenia) throws Exception {
        return mvc.perform(post("/pacientes/activar-cuenta")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"documento": "%s", "codigo": "%s", "contrasenia": "%s"}
                        """.formatted(documento, codigo, contrasenia)));
    }

    // Un usuario con ese rol, que el filtro de seguridad encuentra por su correo, y la cabecera con su token.
    private String tokenDe(Rol rol) {
        var usuario = new Usuario(CORREO, "hash", rol);
        when(usuarioRepository.findByCorreo(CORREO)).thenReturn(usuario);
        return "Bearer " + tokenService.generateToken(usuario);
    }
}
