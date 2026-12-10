package com.voll.api.domain.cancelacion;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.Consulta;
import com.voll.api.domain.consulta.ConsultaRepository;
import com.voll.api.domain.consulta.EstadoConsulta;
import com.voll.api.domain.consulta.MotivoCancelamiento;
import com.voll.api.domain.medico.Especialidad;
import com.voll.api.domain.medico.Medico;
import com.voll.api.domain.paciente.Paciente;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.sql.SQLIntegrityConstraintViolationException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Optional;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Prueba las reglas de las solicitudes de cancelación (docs/adr/0021) sin Spring ni base de datos: los repositorios
 * son simulados con Mockito, y la hora de la clínica es un reloj parado. Quién pide, de qué consulta y hasta cuándo;
 * que pedir no cancela; que aprobar cancela con «El médico canceló» y deja quién lo autorizó; y que una solicitud
 * respondida ya no cambia. Las consultas a MySQL y la regla de V12 las prueba SolicitudesDeCancelacionConMySQLTest.
 */
@ExtendWith(MockitoExtension.class)
class SolicitudesDeCancelacionTest {

    // La consulta de prueba es el lunes 16 de noviembre de 2026 a las 10:00, y en la clínica son las 9:00: falta una
    // hora, mucho menos que las 24 que se le piden al paciente para cancelar.
    private static final LocalDateTime LUNES_A_LAS_10 = LocalDateTime.of(2026, 11, 16, 10, 0);
    private static final LocalDateTime LUNES_A_LAS_9 = LUNES_A_LAS_10.minusHours(1);
    private static final String MOTIVO = "Tengo una cirugía de emergencia";
    private static final String YA_PEDIDA = "Ya pediste la cancelación de esta consulta: espera la respuesta";
    private static final String YA_RESPONDIDA = "Esta solicitud ya fue respondida";

    @Mock
    private ConsultaRepository consultaRepository;
    @Mock
    private SolicitudDeCancelacionRepository solicitudRepository;

    private SolicitudesDeCancelacion solicitudes;

    @BeforeEach
    void crearSolicitudes() {
        solicitudes = solicitudesALas(LUNES_A_LAS_9);
    }

    private SolicitudesDeCancelacion solicitudesALas(LocalDateTime horaEnLima) {
        var reloj = Clock.fixed(horaEnLima.atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA);
        return new SolicitudesDeCancelacion(consultaRepository, solicitudRepository, reloj);
    }

    // ----- Pedir -----

    @Test
    @DisplayName("El médico pide la cancelación de su consulta una hora antes: queda pendiente y la consulta sigue")
    void elMedicoPideLaCancelacion() {
        var consulta = consultaProgramada(medico(1L));
        var cuenta = cuentaDeMedico(medico(1L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        var pedido = solicitudes.pedir(10L, "  " + MOTIVO + "  ", cuenta);

        var guardada = ArgumentCaptor.forClass(SolicitudDeCancelacion.class);
        verify(solicitudRepository).saveAndFlush(guardada.capture());
        assertThat(guardada.getValue().getConsulta()).isSameAs(consulta);
        assertThat(guardada.getValue().getMotivo()).isEqualTo(MOTIVO);
        assertThat(guardada.getValue().getEstado()).isEqualTo(EstadoSolicitudDeCancelacion.PENDIENTE);
        assertThat(guardada.getValue().getPedidaPor()).isSameAs(cuenta);
        assertThat(guardada.getValue().getPedidaEn()).isEqualTo(LUNES_A_LAS_9);
        assertThat(pedido).isEqualTo(new DatosCancelacionPedida(EstadoSolicitudDeCancelacion.PENDIENTE, MOTIVO, null));
        // Pedir no cancela: eso lo decide un administrador.
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    @Test
    @DisplayName("Un médico no pide la cancelación de la consulta de otro médico")
    void otroMedicoNoPide() {
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consultaProgramada(medico(1L))));

        assertThatThrownBy(() -> solicitudes.pedir(10L, MOTIVO, cuentaDeMedico(medico(4L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Solo puedes pedir la cancelación de tus consultas");
        verify(solicitudRepository, never()).saveAndFlush(any());
    }

    @ParameterizedTest
    @EnumSource(value = EstadoConsulta.class, names = {"ATENDIDA", "CANCELADA", "NO_ASISTIO"})
    @DisplayName("Solo se pide la cancelación de una consulta programada")
    void soloDeUnaProgramada(EstadoConsulta estado) {
        var consulta = new Consulta(10L, medico(1L), paciente(), LUNES_A_LAS_10, null, estado);
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        assertThatThrownBy(() -> solicitudes.pedir(10L, MOTIVO, cuentaDeMedico(medico(1L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Solo se puede cancelar una consulta programada");
        verify(solicitudRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("Un minuto antes de la hora de la consulta todavía se pide")
    void unMinutoAntesSePide() {
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consultaProgramada(medico(1L))));

        solicitudesALas(LUNES_A_LAS_10.minusMinutes(1)).pedir(10L, MOTIVO, cuentaDeMedico(medico(1L)));

        verify(solicitudRepository).saveAndFlush(any());
    }

    // Desde la hora de la consulta ya no se cancela: se marca atendida o «No asistió» (docs/adr/0020).
    @ParameterizedTest(name = "a las {0}")
    @ValueSource(strings = {"10:00", "10:30"})
    @DisplayName("Desde la hora de la consulta ya no se pide la cancelación")
    void desdeLaHoraNoSePide(LocalTime hora) {
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consultaProgramada(medico(1L))));

        assertThatThrownBy(() -> solicitudesALas(LUNES_A_LAS_10.with(hora))
                .pedir(10L, MOTIVO, cuentaDeMedico(medico(1L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("Ya pasó la hora de la consulta");
        verify(solicitudRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("Si ya pidió la cancelación y espera la respuesta, no se pide otra vez")
    void unaPendientePorConsulta() {
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consultaProgramada(medico(1L))));
        when(solicitudRepository.existsByConsultaIdAndEstado(10L, EstadoSolicitudDeCancelacion.PENDIENTE))
                .thenReturn(true);

        assertThatThrownBy(() -> solicitudes.pedir(10L, MOTIVO, cuentaDeMedico(medico(1L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessage(YA_PEDIDA);
        verify(solicitudRepository, never()).saveAndFlush(any());
    }

    // Dos pedidos que llegan a la vez pasan los dos la revisión, y la base rechaza el segundo por la regla de V12.
    @Test
    @DisplayName("Si dos pedidos de la misma consulta llegan a la vez, el segundo recibe el mismo aviso")
    void dosPedidosALaVez() {
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consultaProgramada(medico(1L))));
        when(solicitudRepository.saveAndFlush(any()))
                .thenThrow(choqueConLaRegla("uk_solicitudes_cancelacion_una_pendiente"));

        assertThatThrownBy(() -> solicitudes.pedir(10L, MOTIVO, cuentaDeMedico(medico(1L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessage(YA_PEDIDA);
    }

    @Test
    @DisplayName("Otro error de la base no se disfraza de ese aviso: sigue tal cual")
    void otroErrorDeLaBaseSigue() {
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consultaProgramada(medico(1L))));
        var otroError = choqueConLaRegla("fk_solicitudes_cancelacion_pedida_por");
        when(solicitudRepository.saveAndFlush(any())).thenThrow(otroError);

        assertThatThrownBy(() -> solicitudes.pedir(10L, MOTIVO, cuentaDeMedico(medico(1L))))
                .isSameAs(otroError);
    }

    // ----- Aprobar y rechazar -----

    // Un minuto antes de la consulta todavía se aprueba.
    @Test
    @DisplayName("El administrador aprueba: la consulta se cancela con «El médico canceló», y queda quién y cuándo")
    void elAdministradorAprueba() {
        var consulta = consultaProgramada(medico(1L));
        var solicitud = pendiente(consulta);
        var administrador = administrador();
        when(solicitudRepository.findById(5L)).thenReturn(Optional.of(solicitud));

        var respondida = solicitudesALas(LUNES_A_LAS_10.minusMinutes(1)).aprobar(5L, administrador);

        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.CANCELADA);
        assertThat(consulta.getMotivo()).isEqualTo(MotivoCancelamiento.MEDICO_CANCELO);
        assertThat(solicitud.getEstado()).isEqualTo(EstadoSolicitudDeCancelacion.APROBADA);
        assertThat(solicitud.getRespondidaPor()).isSameAs(administrador);
        assertThat(solicitud.getRespondidaEn()).isEqualTo(LUNES_A_LAS_10.minusMinutes(1));
        assertThat(respondida.estado()).isEqualTo(EstadoSolicitudDeCancelacion.APROBADA);
        assertThat(respondida.estadoConsulta()).isEqualTo(EstadoConsulta.CANCELADA);
        assertThat(respondida.respondidaPor()).isEqualTo("admin@ejemplo.com");
        // Para avisarle al paciente, que no recibe correos.
        assertThat(respondida.pacienteTelefono()).isEqualTo("987654321");
    }

    @ParameterizedTest(name = "a las {0}")
    @ValueSource(strings = {"10:00", "10:30"})
    @DisplayName("Desde la hora de la consulta ya no se aprueba, y todo queda como estaba")
    void desdeLaHoraNoSeAprueba(LocalTime hora) {
        var consulta = consultaProgramada(medico(1L));
        var solicitud = pendiente(consulta);
        when(solicitudRepository.findById(5L)).thenReturn(Optional.of(solicitud));

        assertThatThrownBy(() -> solicitudesALas(LUNES_A_LAS_10.with(hora)).aprobar(5L, administrador()))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Ya pasó la hora de la consulta: ya no se puede cancelar");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
        assertThat(solicitud.getEstado()).isEqualTo(EstadoSolicitudDeCancelacion.PENDIENTE);
    }

    // El paciente la canceló mientras la solicitud esperaba. El administrador la cierra rechazándola.
    @Test
    @DisplayName("Si la consulta ya no está programada, no se aprueba: la solicitud sigue pendiente")
    void noSeApruebaSiYaNoEstaProgramada() {
        var consulta = consultaProgramada(medico(1L));
        var solicitud = pendiente(consulta);
        consulta.cancelar(MotivoCancelamiento.PACIENTE_DESISTIO);
        when(solicitudRepository.findById(5L)).thenReturn(Optional.of(solicitud));

        assertThatThrownBy(() -> solicitudes.aprobar(5L, administrador()))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Solo se puede cancelar una consulta programada");
        assertThat(consulta.getMotivo()).isEqualTo(MotivoCancelamiento.PACIENTE_DESISTIO);
        assertThat(solicitud.getEstado()).isEqualTo(EstadoSolicitudDeCancelacion.PENDIENTE);
    }

    @Test
    @DisplayName("El administrador rechaza con su respuesta: la consulta sigue programada, y queda quién y cuándo")
    void elAdministradorRechaza() {
        var consulta = consultaProgramada(medico(1L));
        var solicitud = pendiente(consulta);
        var administrador = administrador();
        when(solicitudRepository.findById(5L)).thenReturn(Optional.of(solicitud));

        var respondida = solicitudes.rechazar(5L, "  No hay otro cardiólogo ese día  ", administrador);

        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
        assertThat(solicitud.getEstado()).isEqualTo(EstadoSolicitudDeCancelacion.RECHAZADA);
        assertThat(solicitud.getRespuesta()).isEqualTo("No hay otro cardiólogo ese día");
        assertThat(solicitud.getRespondidaPor()).isSameAs(administrador);
        assertThat(solicitud.getRespondidaEn()).isEqualTo(LUNES_A_LAS_9);
        assertThat(respondida.respuesta()).isEqualTo("No hay otro cardiólogo ese día");
    }

    // Así se cierra una solicitud que ya no sirve: la consulta se canceló por otro lado, o ya pasó su hora.
    @Test
    @DisplayName("Se rechaza aunque la consulta ya no esté programada y haya pasado su hora")
    void seRechazaAunqueYaNoSirva() {
        var consulta = consultaProgramada(medico(1L));
        var solicitud = pendiente(consulta);
        consulta.cancelar(MotivoCancelamiento.PACIENTE_DESISTIO);
        when(solicitudRepository.findById(5L)).thenReturn(Optional.of(solicitud));

        solicitudesALas(LUNES_A_LAS_10.plusDays(1)).rechazar(5L, "El paciente ya la había cancelado", administrador());

        assertThat(solicitud.getEstado()).isEqualTo(EstadoSolicitudDeCancelacion.RECHAZADA);
    }

    @Test
    @DisplayName("Una solicitud rechazada ya no se aprueba: la consulta sigue programada")
    void unaRechazadaNoSeAprueba() {
        var consulta = consultaProgramada(medico(1L));
        var solicitud = pendiente(consulta);
        solicitud.rechazar(administrador(), "No hay otro cardiólogo ese día", LUNES_A_LAS_9);
        when(solicitudRepository.findById(5L)).thenReturn(Optional.of(solicitud));

        assertThatThrownBy(() -> solicitudes.aprobar(5L, administrador()))
                .isInstanceOf(ValidacionException.class)
                .hasMessage(YA_RESPONDIDA);
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
        assertThat(solicitud.getEstado()).isEqualTo(EstadoSolicitudDeCancelacion.RECHAZADA);
    }

    @Test
    @DisplayName("Una solicitud aprobada ya no se rechaza: no cambia quién la aprobó")
    void unaAprobadaNoSeRechaza() {
        var solicitud = pendiente(consultaProgramada(medico(1L)));
        var quienAprobo = administrador();
        solicitud.aprobar(quienAprobo, LUNES_A_LAS_9);
        when(solicitudRepository.findById(5L)).thenReturn(Optional.of(solicitud));
        var otroAdministrador = new Usuario("otro.admin@ejemplo.com", "sin-uso", Rol.ADMINISTRADOR);

        assertThatThrownBy(() -> solicitudes.rechazar(5L, "Mejor no", otroAdministrador))
                .isInstanceOf(ValidacionException.class)
                .hasMessage(YA_RESPONDIDA);
        assertThat(solicitud.getEstado()).isEqualTo(EstadoSolicitudDeCancelacion.APROBADA);
        assertThat(solicitud.getRespondidaPor()).isSameAs(quienAprobo);
        assertThat(solicitud.getRespuesta()).isNull();
    }

    @Test
    @DisplayName("Una solicitud que no existe se avisa")
    void unaQueNoExiste() {
        when(solicitudRepository.findById(5L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> solicitudes.aprobar(5L, administrador()))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("No existe una solicitud de cancelación con ese id");
    }

    // ----- Datos de prueba -----

    private static Medico medico(Long id) {
        return new Medico(id, true, "Dra. Ana Torres", null, null, null, Especialidad.CARDIOLOGIA, null);
    }

    private static Paciente paciente() {
        return new Paciente(2L, "Luis Pérez", true, null, "987654321", null, null, null, null, null);
    }

    private static Consulta consultaProgramada(Medico medico) {
        return new Consulta(10L, medico, paciente(), LUNES_A_LAS_10, null, EstadoConsulta.PROGRAMADA);
    }

    // Una solicitud de esa consulta, que su médico pidió a las 8:00 y espera respuesta.
    private static SolicitudDeCancelacion pendiente(Consulta consulta) {
        return new SolicitudDeCancelacion(consulta, MOTIVO, cuentaDeMedico(consulta.getMedico()),
                LUNES_A_LAS_9.minusHours(1));
    }

    private static Usuario cuentaDeMedico(Medico medico) {
        var usuario = new Usuario("medico@ejemplo.com", "sin-uso", Rol.MEDICO);
        usuario.asignarMedico(medico);
        return usuario;
    }

    private static Usuario administrador() {
        return new Usuario("admin@ejemplo.com", "sin-uso", Rol.ADMINISTRADOR);
    }

    // Lo que llega cuando la base rechaza el cambio por la regla con ese nombre: el error de Spring envuelve el de
    // Hibernate, que trae el nombre de la regla, y ese envuelve el de MySQL.
    private static DataIntegrityViolationException choqueConLaRegla(String regla) {
        var deMySQL = new SQLIntegrityConstraintViolationException("El cambio rompe la regla " + regla);
        return new DataIntegrityViolationException("could not execute statement",
                new ConstraintViolationException("could not execute statement", deMySQL, regla));
    }
}
