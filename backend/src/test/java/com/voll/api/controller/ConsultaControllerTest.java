package com.voll.api.controller;

import com.voll.api.domain.cancelacion.DatosCancelacionPedida;
import com.voll.api.domain.cancelacion.EstadoSolicitudDeCancelacion;
import com.voll.api.domain.cancelacion.SolicitudesDeCancelacion;
import com.voll.api.domain.consulta.DatosDetalleConsulta;
import com.voll.api.domain.consulta.EstadoConsulta;
import com.voll.api.domain.consulta.MotivoCancelamiento;
import com.voll.api.domain.consulta.ReservaDeConsultas;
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
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Prueba lo que usa el panel de recepción para ver y cancelar las consultas de un paciente (paso 3 de BUG-04 de
 * docs/revisiones/0001-revision-inicial.md): quién puede pedir GET /consultas/paciente/{id}, y que recepción
 * cancela con POST /consultas/{id}/cancelar y el motivo en el cuerpo. También que el paciente cancela desde su panel
 * sin motivo. Usa la seguridad real (SecurityConfigurations, SecurityFilter, TokenService y los @PreAuthorize del
 * controlador); solo se simulan la base de datos (UsuarioRepository), ReservaDeConsultas y SolicitudesDeCancelacion.
 * El médico ya no cancela: pide la cancelación con su motivo (docs/adr/0021).
 */
@WebMvcTest(controllers = ConsultaController.class,
        properties = "api.security.token.secret=secreto-solo-para-pruebas-de-32-bytes-o-mas")
@Import({SecurityConfigurations.class, CorsConfig.class, TokenService.class})
class ConsultaControllerTest {

    private static final String CORREO = "usuario@ejemplo.com";
    private static final String MOTIVO = "Tengo un congreso médico ese día";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private TokenService tokenService;

    @MockitoBean
    private UsuarioRepository usuarioRepository;

    @MockitoBean
    private ReservaDeConsultas reserva;

    @MockitoBean
    private SolicitudesDeCancelacion solicitudes;

    // Recepción las ve para cancelarlas cuando el paciente lo pide, y el administrador también puede verlas.
    // El paciente ve las suyas en /consultas/me, y el médico, su agenda en /consultas/medico.
    @ParameterizedTest(name = "{0} recibe {1}")
    @CsvSource({"RECEPCIONISTA, 200", "ADMINISTRADOR, 200", "PACIENTE, 403", "MEDICO, 403"})
    @DisplayName("Las consultas de un paciente son de recepción y del administrador, no del paciente ni del médico")
    void consultasDeUnPaciente(Rol rol, int estadoEsperado) throws Exception {
        when(reserva.listarConsultasDeUnPaciente(7L)).thenReturn(List.of());

        mvc.perform(get("/consultas/paciente/7").header("Authorization", tokenDe(rol)))
                .andExpect(status().is(estadoEsperado));
    }

    @Test
    @DisplayName("Recepción recibe las consultas que da ReservaDeConsultas, con su médico")
    void recepcionRecibeLasConsultas() throws Exception {
        when(reserva.listarConsultasDeUnPaciente(7L)).thenReturn(List.of(new DatosDetalleConsulta(
                10L, 3L, "Ana Torres", Especialidad.CARDIOLOGIA, 7L, LocalDateTime.of(2026, 12, 1, 10, 0),
                EstadoConsulta.PROGRAMADA)));

        mvc.perform(get("/consultas/paciente/7").header("Authorization", tokenDe(Rol.RECEPCIONISTA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(10))
                .andExpect(jsonPath("$[0].medicoNombre").value("Ana Torres"));
    }

    @Test
    @DisplayName("Recepción cancela una consulta con el motivo en el cuerpo del POST")
    void recepcionCancelaConMotivo() throws Exception {
        mvc.perform(post("/consultas/10/cancelar")
                        .header("Authorization", tokenDe(Rol.RECEPCIONISTA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\": \"PACIENTE_DESISTIO\"}"))
                .andExpect(status().isNoContent());

        verify(reserva).cancelar(eq(10L), eq(MotivoCancelamiento.PACIENTE_DESISTIO),
                argThat(usuario -> usuario.getRol() == Rol.RECEPCIONISTA));
    }

    @Test
    @DisplayName("El paciente cancela con el cuerpo vacío: el motivo lo pone ReservaDeConsultas")
    void elPacienteCancelaSinMotivo() throws Exception {
        mvc.perform(post("/consultas/10/cancelar")
                        .header("Authorization", tokenDe(Rol.PACIENTE))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNoContent());

        verify(reserva).cancelar(eq(10L), isNull(), argThat(usuario -> usuario.getRol() == Rol.PACIENTE));
    }

    @Test
    @DisplayName("Un motivo que no existe responde 400 y no llega a ReservaDeConsultas")
    void unMotivoQueNoExisteNoSeCancela() throws Exception {
        mvc.perform(post("/consultas/10/cancelar")
                        .header("Authorization", tokenDe(Rol.RECEPCIONISTA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\": \"SE_OLVIDO\"}"))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(reserva);
    }

    // El médico ya no cancela directo: pide la cancelación, y la aprueba un administrador (docs/adr/0021).
    @ParameterizedTest(name = "{0} recibe {1}")
    @CsvSource({"PACIENTE, 204", "RECEPCIONISTA, 204", "ADMINISTRADOR, 204", "MEDICO, 403"})
    @DisplayName("Cancelan el paciente, recepción y el administrador; el médico, no")
    void quienCancela(Rol rol, int estadoEsperado) throws Exception {
        mvc.perform(post("/consultas/10/cancelar")
                        .header("Authorization", tokenDe(rol))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\": \"OTROS\"}"))
                .andExpect(status().is(estadoEsperado));
    }

    // ----- «No asistió» (docs/adr/0020) -----

    @ParameterizedTest(name = "{0} recibe {1}")
    @CsvSource({"MEDICO, 200", "PACIENTE, 403", "RECEPCIONISTA, 403", "ADMINISTRADOR, 403"})
    @DisplayName("Solo el médico marca que el paciente no vino")
    void soloElMedicoMarcaNoAsistio(Rol rol, int estadoEsperado) throws Exception {
        when(reserva.marcarNoAsistio(eq(10L), any())).thenReturn(new DatosDetalleConsulta(
                10L, 3L, "Ana Torres", Especialidad.CARDIOLOGIA, 7L, LocalDateTime.of(2026, 12, 1, 10, 0),
                EstadoConsulta.NO_ASISTIO));

        mvc.perform(post("/consultas/10/no-asistio").header("Authorization", tokenDe(rol)))
                .andExpect(status().is(estadoEsperado));
    }

    @Test
    @DisplayName("El médico marca «No asistió» y recibe la consulta con su estado nuevo")
    void elMedicoMarcaNoAsistio() throws Exception {
        when(reserva.marcarNoAsistio(eq(10L), any())).thenReturn(new DatosDetalleConsulta(
                10L, 3L, "Ana Torres", Especialidad.CARDIOLOGIA, 7L, LocalDateTime.of(2026, 12, 1, 10, 0),
                EstadoConsulta.NO_ASISTIO));

        mvc.perform(post("/consultas/10/no-asistio").header("Authorization", tokenDe(Rol.MEDICO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("NO_ASISTIO"));

        verify(reserva).marcarNoAsistio(eq(10L), argThat(usuario -> usuario.getRol() == Rol.MEDICO));
    }

    @Test
    @DisplayName("Sin sesión no se marca «No asistió»: responde 401")
    void sinSesionNoSeMarcaNoAsistio() throws Exception {
        mvc.perform(post("/consultas/10/no-asistio"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(reserva);
    }

    // ----- Pedir la cancelación (docs/adr/0021) -----

    @ParameterizedTest(name = "{0} recibe {1}")
    @CsvSource({"MEDICO, 200", "PACIENTE, 403", "RECEPCIONISTA, 403", "ADMINISTRADOR, 403"})
    @DisplayName("Solo el médico pide la cancelación de una consulta")
    void soloElMedicoPideLaCancelacion(Rol rol, int estadoEsperado) throws Exception {
        when(solicitudes.pedir(eq(10L), any(), any())).thenReturn(pedidoPendiente());

        mvc.perform(pedirCancelacion(motivoEnJson(MOTIVO)).header("Authorization", tokenDe(rol)))
                .andExpect(status().is(estadoEsperado));
    }

    @Test
    @DisplayName("El médico pide la cancelación con su motivo, y recibe cómo quedó el pedido")
    void elMedicoPideLaCancelacion() throws Exception {
        when(solicitudes.pedir(eq(10L), any(), any())).thenReturn(pedidoPendiente());

        mvc.perform(pedirCancelacion(motivoEnJson(MOTIVO)).header("Authorization", tokenDe(Rol.MEDICO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("PENDIENTE"))
                .andExpect(jsonPath("$.motivo").value(MOTIVO));

        verify(solicitudes).pedir(eq(10L), eq(MOTIVO), argThat(usuario -> usuario.getRol() == Rol.MEDICO));
    }

    // Diez espacios tienen el largo, pero no dicen nada.
    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = {"{}", "{\"motivo\": \"\"}", "{\"motivo\": \"          \"}", "{\"motivo\": \"Me voy\"}"})
    @DisplayName("Sin motivo, o con menos de 10 caracteres, responde 400 y no se pide")
    void sinMotivoNoSePide(String cuerpo) throws Exception {
        mvc.perform(pedirCancelacion(cuerpo).header("Authorization", tokenDe(Rol.MEDICO)))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(solicitudes);
    }

    // 500 es lo que cabe en la columna motivo de V12.
    @ParameterizedTest(name = "{0} caracteres: {1}")
    @CsvSource({"10, 200", "500, 200", "501, 400"})
    @DisplayName("El motivo va de 10 a 500 caracteres, lo que cabe en la base")
    void elMotivoCabeEnLaBase(int largo, int estadoEsperado) throws Exception {
        when(solicitudes.pedir(eq(10L), any(), any())).thenReturn(pedidoPendiente());

        mvc.perform(pedirCancelacion(motivoEnJson("x".repeat(largo))).header("Authorization", tokenDe(Rol.MEDICO)))
                .andExpect(status().is(estadoEsperado));
    }

    @Test
    @DisplayName("Sin sesión no se pide la cancelación: responde 401")
    void sinSesionNoSePide() throws Exception {
        mvc.perform(pedirCancelacion(motivoEnJson(MOTIVO)))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(solicitudes);
    }

    private static MockHttpServletRequestBuilder pedirCancelacion(String cuerpo) {
        return post("/consultas/10/pedir-cancelacion").contentType(MediaType.APPLICATION_JSON).content(cuerpo);
    }

    private static String motivoEnJson(String motivo) {
        return "{\"motivo\": \"" + motivo + "\"}";
    }

    private static DatosCancelacionPedida pedidoPendiente() {
        return new DatosCancelacionPedida(EstadoSolicitudDeCancelacion.PENDIENTE, MOTIVO, null);
    }

    // Un usuario con ese rol, que el filtro de seguridad encuentra por su correo, y la cabecera con su token.
    private String tokenDe(Rol rol) {
        var usuario = new Usuario(CORREO, "hash", rol);
        when(usuarioRepository.findByCorreo(CORREO)).thenReturn(usuario);
        return "Bearer " + tokenService.generateToken(usuario);
    }
}
