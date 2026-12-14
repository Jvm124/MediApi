package com.voll.api.controller;

import com.voll.api.domain.cancelacion.DatosSolicitudDeCancelacion;
import com.voll.api.domain.cancelacion.EstadoSolicitudDeCancelacion;
import com.voll.api.domain.cancelacion.SolicitudesDeCancelacion;
import com.voll.api.domain.consulta.EstadoConsulta;
import com.voll.api.domain.medico.Especialidad;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.domain.usuario.UsuarioRepository;
import com.voll.api.infra.security.CorsConfig;
import com.voll.api.infra.security.SecurityConfigurations;
import com.voll.api.infra.security.TokenService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Prueba quién ve y responde las solicitudes de cancelación de los médicos (docs/adr/0021): solo el administrador.
 * También que rechazar exige escribir por qué. Usa la seguridad real (SecurityConfigurations, SecurityFilter,
 * TokenService y los @PreAuthorize del controlador); solo se simulan la base de datos (UsuarioRepository) y
 * SolicitudesDeCancelacion.
 */
@WebMvcTest(controllers = SolicitudDeCancelacionController.class,
        properties = "api.security.token.secret=secreto-solo-para-pruebas-de-32-bytes-o-mas")
@Import({SecurityConfigurations.class, CorsConfig.class, TokenService.class})
class SolicitudDeCancelacionControllerTest {

    private static final String CORREO = "usuario@ejemplo.com";
    private static final String RESPUESTA = "No hay otro cardiólogo ese día";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private TokenService tokenService;

    @MockitoBean
    private UsuarioRepository usuarioRepository;

    @MockitoBean
    private SolicitudesDeCancelacion solicitudes;

    // Con un cuerpo válido, para que la respuesta dependa solo de quién pide.
    @ParameterizedTest(name = "{0} {1}")
    @CsvSource({
            "GET, /solicitudes-cancelacion/pendientes",
            "GET, /solicitudes-cancelacion/respondidas",
            "POST, /solicitudes-cancelacion/5/aprobar",
            "POST, /solicitudes-cancelacion/5/rechazar"})
    @DisplayName("Solo el administrador ve y responde las solicitudes: los demás reciben 403, y sin sesión, 401")
    void soloElAdministrador(String metodo, String ruta) throws Exception {
        for (var rol : List.of(Rol.MEDICO, Rol.RECEPCIONISTA, Rol.PACIENTE)) {
            mvc.perform(pedido(metodo, ruta).header("Authorization", tokenDe(rol)))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(pedido(metodo, ruta))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(solicitudes);
    }

    @Test
    @DisplayName("El administrador ve las pendientes, con el motivo y el teléfono del paciente para avisarle")
    void elAdministradorVeLasPendientes() throws Exception {
        when(solicitudes.pendientes()).thenReturn(List.of(solicitud(EstadoSolicitudDeCancelacion.PENDIENTE, null)));

        mvc.perform(get("/solicitudes-cancelacion/pendientes").header("Authorization", tokenDe(Rol.ADMINISTRADOR)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(5))
                .andExpect(jsonPath("$[0].motivo").value("Tengo una cirugía de emergencia"))
                .andExpect(jsonPath("$[0].pacienteTelefono").value("987654321"));
    }

    @Test
    @DisplayName("Las respondidas llegan por páginas de 10, y se puede pedir otra página")
    void lasRespondidasLleganPorPaginas() throws Exception {
        when(solicitudes.respondidas(any())).thenReturn(new PageImpl<>(List.of()));

        mvc.perform(get("/solicitudes-cancelacion/respondidas?page=2")
                        .header("Authorization", tokenDe(Rol.ADMINISTRADOR)))
                .andExpect(status().isOk());

        verify(solicitudes).respondidas(argThat(pagina -> pagina.getPageNumber() == 2 && pagina.getPageSize() == 10));
    }

    @Test
    @DisplayName("El administrador aprueba, y la solicitud se responde a su nombre")
    void elAdministradorAprueba() throws Exception {
        when(solicitudes.aprobar(eq(5L), any())).thenReturn(solicitud(EstadoSolicitudDeCancelacion.APROBADA, null));

        mvc.perform(post("/solicitudes-cancelacion/5/aprobar").header("Authorization", tokenDe(Rol.ADMINISTRADOR)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("APROBADA"));

        verify(solicitudes).aprobar(eq(5L), argThat(usuario -> usuario.getRol() == Rol.ADMINISTRADOR));
    }

    @Test
    @DisplayName("El administrador rechaza con su respuesta, que verá el médico")
    void elAdministradorRechaza() throws Exception {
        when(solicitudes.rechazar(eq(5L), any(), any()))
                .thenReturn(solicitud(EstadoSolicitudDeCancelacion.RECHAZADA, RESPUESTA));

        mvc.perform(rechazar(respuestaEnJson(RESPUESTA)).header("Authorization", tokenDe(Rol.ADMINISTRADOR)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.respuesta").value(RESPUESTA));

        verify(solicitudes).rechazar(eq(5L), eq(RESPUESTA),
                argThat(usuario -> usuario.getRol() == Rol.ADMINISTRADOR));
    }

    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = {"{}", "{\"respuesta\": \"\"}", "{\"respuesta\": \"   \"}"})
    @DisplayName("Para rechazar hay que escribir por qué: sin respuesta, 400")
    void sinRespuestaNoSeRechaza(String cuerpo) throws Exception {
        mvc.perform(rechazar(cuerpo).header("Authorization", tokenDe(Rol.ADMINISTRADOR)))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(solicitudes);
    }

    // 500 es lo que cabe en la columna respuesta de V12.
    @ParameterizedTest(name = "{0} caracteres: {1}")
    @CsvSource({"500, 200", "501, 400"})
    @DisplayName("La respuesta cabe en la base: hasta 500 caracteres")
    void laRespuestaCabeEnLaBase(int largo, int estadoEsperado) throws Exception {
        when(solicitudes.rechazar(eq(5L), any(), any()))
                .thenReturn(solicitud(EstadoSolicitudDeCancelacion.RECHAZADA, RESPUESTA));

        mvc.perform(rechazar(respuestaEnJson("x".repeat(largo))).header("Authorization", tokenDe(Rol.ADMINISTRADOR)))
                .andExpect(status().is(estadoEsperado));
    }

    private static MockHttpServletRequestBuilder pedido(String metodo, String ruta) {
        return request(HttpMethod.valueOf(metodo), ruta)
                .contentType(MediaType.APPLICATION_JSON)
                .content(respuestaEnJson(RESPUESTA));
    }

    private static MockHttpServletRequestBuilder rechazar(String cuerpo) {
        return post("/solicitudes-cancelacion/5/rechazar").contentType(MediaType.APPLICATION_JSON).content(cuerpo);
    }

    private static String respuestaEnJson(String respuesta) {
        return "{\"respuesta\": \"" + respuesta + "\"}";
    }

    private static DatosSolicitudDeCancelacion solicitud(EstadoSolicitudDeCancelacion estado, String respuesta) {
        var pendiente = estado == EstadoSolicitudDeCancelacion.PENDIENTE;
        return new DatosSolicitudDeCancelacion(5L, 10L, LocalDateTime.of(2026, 12, 15, 10, 0),
                estado == EstadoSolicitudDeCancelacion.APROBADA ? EstadoConsulta.CANCELADA : EstadoConsulta.PROGRAMADA,
                "Ana Torres", Especialidad.CARDIOLOGIA, "Luis Pérez", "987654321",
                "Tengo una cirugía de emergencia", estado, LocalDateTime.of(2026, 12, 14, 9, 0),
                pendiente ? null : "admin@ejemplo.com", pendiente ? null : LocalDateTime.of(2026, 12, 14, 9, 30),
                respuesta);
    }

    // Un usuario con ese rol, que el filtro de seguridad encuentra por su correo, y la cabecera con su token.
    private String tokenDe(Rol rol) {
        var usuario = new Usuario(CORREO, "hash", rol);
        when(usuarioRepository.findByCorreo(CORREO)).thenReturn(usuario);
        return "Bearer " + tokenService.generateToken(usuario);
    }
}
