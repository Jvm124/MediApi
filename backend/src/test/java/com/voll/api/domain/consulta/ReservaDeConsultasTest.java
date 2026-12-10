package com.voll.api.domain.consulta;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.cancelacion.DatosCancelacionPedida;
import com.voll.api.domain.cancelacion.EstadoSolicitudDeCancelacion;
import com.voll.api.domain.cancelacion.SolicitudDeCancelacion;
import com.voll.api.domain.cancelacion.SolicitudDeCancelacionRepository;
import com.voll.api.domain.consulta.validaciones.ValidadorCancelamientoDeConsulta;
import com.voll.api.domain.consulta.validaciones.ValidadorDeConsultas;
import com.voll.api.domain.medico.Especialidad;
import com.voll.api.domain.medico.Medico;
import com.voll.api.domain.medico.MedicoRepository;
import com.voll.api.domain.paciente.Paciente;
import com.voll.api.domain.paciente.PacienteRepository;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.sql.SQLIntegrityConstraintViolationException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Prueba las reglas de ReservaDeConsultas sin Spring ni base de datos: los repositorios y los validadores son
 * simulados con Mockito, y la hora de la clínica es un reloj parado (Clock.fixed). Así se prueba solo lo que decide
 * esta clase: a nombre de quién se reserva, qué médico se elige, quién puede cancelar una consulta, quién y desde
 * qué hora puede atenderla y qué pasa cuando un validador o la base dicen que no. Lo que depende de las consultas a
 * MySQL lo prueba ReservaDeConsultasConMySQLTest, y dos reservas que llegan a la vez, DobleReservaConMySQLTest.
 */
@ExtendWith(MockitoExtension.class)
class ReservaDeConsultasTest {

    private static final LocalDateTime LUNES_A_LAS_10 = LocalDateTime.of(2026, 11, 16, 10, 0);

    @Mock
    private MedicoRepository medicoRepository;
    @Mock
    private PacienteRepository pacienteRepository;
    @Mock
    private ConsultaRepository consultaRepository;
    @Mock
    private SolicitudDeCancelacionRepository solicitudRepository;
    @Mock
    private ValidadorDeConsultas validador;
    @Mock
    private ValidadorCancelamientoDeConsulta validadorDeCancelacion;

    private ReservaDeConsultas reserva;

    @BeforeEach
    void crearReserva() {
        // Salvo que la prueba diga otra hora, en la clínica son las 10:30 del lunes: media hora después de la hora de
        // las consultas de prueba.
        reserva = reservaALas(LUNES_A_LAS_10.plusMinutes(30));
    }

    // Con la inyección por constructor (CAL-01), la prueba arma la clase con piezas simuladas y con un reloj parado
    // en esa hora de Lima (SEC-07).
    private ReservaDeConsultas reservaALas(LocalDateTime horaEnLima) {
        var reloj = Clock.fixed(horaEnLima.atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA);
        return new ReservaDeConsultas(medicoRepository, pacienteRepository, consultaRepository, solicitudRepository,
                List.of(validador), List.of(validadorDeCancelacion), reloj);
    }

    // ----- Reservar -----

    @Test
    @DisplayName("Un paciente siempre reserva a su nombre, aunque envíe el id de otro paciente")
    void unPacienteReservaASuNombre() {
        when(medicoRepository.existsById(1L)).thenReturn(true);
        when(medicoRepository.getReferenceById(1L)).thenReturn(medico(1L));

        var detalle = reserva.reservar(
                new DatosReservaConsulta(1L, 99L, LUNES_A_LAS_10, null), usuarioPaciente(paciente(2L)));

        assertThat(detalle.idPaciente()).isEqualTo(2L);
        assertThat(detalle.idMedico()).isEqualTo(1L);
        assertThat(detalle.estado()).isEqualTo(EstadoConsulta.PROGRAMADA);
        // Los validadores revisan los datos con su paciente (el 2), no con el 99.
        verify(validador).validar(new DatosReservaConsulta(1L, 2L, LUNES_A_LAS_10, null));
        verify(consultaRepository).saveAndFlush(any(Consulta.class));
        verifyNoInteractions(pacienteRepository);
    }

    @Test
    @DisplayName("Un usuario paciente sin ficha de paciente no puede reservar")
    void pacienteSinFichaNoPuedeReservar() {
        assertThatThrownBy(() -> reserva.reservar(
                new DatosReservaConsulta(1L, null, LUNES_A_LAS_10, null), usuarioPaciente(null)))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("no tiene un registro de paciente");
        verify(consultaRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("No reserva con un médico que no existe, y ni siquiera llama a los validadores")
    void noReservaConUnMedicoInexistente() {
        when(pacienteRepository.findById(2L)).thenReturn(Optional.of(paciente(2L)));
        when(medicoRepository.existsById(1L)).thenReturn(false);

        assertThatThrownBy(() -> reserva.reservar(
                new DatosReservaConsulta(1L, 2L, LUNES_A_LAS_10, null), recepcionista()))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("No existe un médico con el id informado");
        verifyNoInteractions(validador);
        verify(consultaRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("Si un validador rechaza la reserva, no se guarda nada")
    void siUnValidadorLaRechazaNoSeGuarda() {
        when(medicoRepository.existsById(1L)).thenReturn(true);
        doThrow(new ValidacionException("La consulta queda fuera del horario de la clínica"))
                .when(validador).validar(any());

        assertThatThrownBy(() -> reserva.reservar(
                new DatosReservaConsulta(1L, null, LUNES_A_LAS_10, null), usuarioPaciente(paciente(2L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("fuera del horario");
        verify(consultaRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("Sin médico, elige uno libre de la especialidad contando solo las consultas programadas")
    void sinMedicoEligeUnoLibreDeLaEspecialidad() {
        when(medicoRepository.elegirMedicoAleatorioDisponibleEnLaFecha(
                Especialidad.CARDIOLOGIA, LUNES_A_LAS_10, EstadoConsulta.PROGRAMADA)).thenReturn(medico(5L));

        var detalle = reserva.reservar(new DatosReservaConsulta(null, null, LUNES_A_LAS_10, Especialidad.CARDIOLOGIA),
                usuarioPaciente(paciente(2L)));

        assertThat(detalle.idMedico()).isEqualTo(5L);
        verify(consultaRepository).saveAndFlush(any(Consulta.class));
    }

    @Test
    @DisplayName("Si no hay un médico libre de esa especialidad, avisa y no guarda nada")
    void sinMedicoLibreAvisa() {
        when(medicoRepository.elegirMedicoAleatorioDisponibleEnLaFecha(
                Especialidad.CARDIOLOGIA, LUNES_A_LAS_10, EstadoConsulta.PROGRAMADA)).thenReturn(null);

        assertThatThrownBy(() -> reserva.reservar(
                new DatosReservaConsulta(null, null, LUNES_A_LAS_10, Especialidad.CARDIOLOGIA),
                usuarioPaciente(paciente(2L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("No existe un médico disponible");
        verify(consultaRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("Sin médico ni especialidad, pide elegir una especialidad")
    void sinMedicoNiEspecialidadPideUnaEspecialidad() {
        assertThatThrownBy(() -> reserva.reservar(
                new DatosReservaConsulta(null, null, LUNES_A_LAS_10, null), usuarioPaciente(paciente(2L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("Es necesario elegir una especialidad");
        verify(consultaRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("Si la base la rechaza porque el horario se acaba de ocupar, avisa como una validación (BUG-06)")
    void siLaBaseLaRechazaPorElHorarioAvisa() {
        when(medicoRepository.existsById(1L)).thenReturn(true);
        when(medicoRepository.getReferenceById(1L)).thenReturn(medico(1L));
        // Así lo nombra MySQL, con la tabla delante.
        when(consultaRepository.saveAndFlush(any(Consulta.class)))
                .thenThrow(choqueConLaRegla("consultas.uk_consultas_medico_fecha"));

        assertThatThrownBy(() -> reserva.reservar(
                new DatosReservaConsulta(1L, null, LUNES_A_LAS_10, null), usuarioPaciente(paciente(2L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Ese horario se acaba de ocupar. Vuelve a intentarlo o elige otro.");
    }

    @Test
    @DisplayName("Si la base la rechaza por otra regla, el error sigue igual hasta TratadorDeErrores")
    void otroErrorDeLaBaseSigueSuCamino() {
        when(medicoRepository.existsById(1L)).thenReturn(true);
        when(medicoRepository.getReferenceById(1L)).thenReturn(medico(1L));
        var otroError = choqueConLaRegla("fk_consultas_paciente_id");
        when(consultaRepository.saveAndFlush(any(Consulta.class))).thenThrow(otroError);

        assertThatThrownBy(() -> reserva.reservar(
                new DatosReservaConsulta(1L, null, LUNES_A_LAS_10, null), usuarioPaciente(paciente(2L))))
                .isSameAs(otroError);
    }

    // ----- Ver las consultas de un paciente (recepción y administrador) -----

    @Test
    @DisplayName("Recepción ve las consultas programadas de un paciente, con su médico (BUG-04)")
    void recepcionVeLasConsultasDeUnPaciente() {
        when(pacienteRepository.existsById(2L)).thenReturn(true);
        when(consultaRepository.buscarProgramadasDelPaciente(2L, EstadoConsulta.PROGRAMADA))
                .thenReturn(List.of(consultaProgramada(medico(1L), paciente(2L))));

        var consultas = reserva.listarConsultasDeUnPaciente(2L);

        assertThat(consultas).containsExactly(new DatosDetalleConsulta(10L, 1L, "Dra. Ana Torres",
                Especialidad.CARDIOLOGIA, 2L, LUNES_A_LAS_10, EstadoConsulta.PROGRAMADA));
    }

    @Test
    @DisplayName("Con un paciente que no existe, avisa y no busca consultas")
    void conUnPacienteQueNoExisteAvisa() {
        when(pacienteRepository.existsById(99L)).thenReturn(false);

        assertThatThrownBy(() -> reserva.listarConsultasDeUnPaciente(99L))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("No existe un paciente con el id informado");
        verifyNoInteractions(consultaRepository);
    }

    // ----- Cancelar -----

    @Test
    @DisplayName("Un paciente cancela su propia consulta sin elegir el motivo: queda «El paciente desistió»")
    void unPacienteCancelaSuConsulta() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        reserva.cancelar(10L, null, usuarioPaciente(paciente(2L)));

        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.CANCELADA);
        assertThat(consulta.getMotivo()).isEqualTo(MotivoCancelamiento.PACIENTE_DESISTIO);
        verify(validadorDeCancelacion).validar(consulta);
    }

    @Test
    @DisplayName("Si el paciente envía otro motivo, no se usa: queda «El paciente desistió»")
    void elPacienteNoEligeElMotivo() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        reserva.cancelar(10L, MotivoCancelamiento.MEDICO_CANCELO, usuarioPaciente(paciente(2L)));

        assertThat(consulta.getMotivo()).isEqualTo(MotivoCancelamiento.PACIENTE_DESISTIO);
    }

    // El médico ya no cancela directo: pide la cancelación desde su agenda, y la aprueba un administrador
    // (docs/adr/0021). El findById es lenient porque la regla se revisa antes de buscar la consulta.
    @Test
    @DisplayName("Un médico ya no cancela directo, ni siquiera su consulta: la pide, y la aprueba un administrador")
    void unMedicoNoCancelaDirecto() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        lenient().when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        assertThatThrownBy(() -> reserva.cancelar(
                10L, MotivoCancelamiento.MEDICO_CANCELO, usuarioMedico(medico(1L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("pide la cancelación desde su agenda");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
        verifyNoInteractions(validadorDeCancelacion);
    }

    @Test
    @DisplayName("Un paciente no puede cancelar la consulta de otro paciente")
    void unPacienteNoCancelaLaDeOtro() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        assertThatThrownBy(() -> reserva.cancelar(
                10L, MotivoCancelamiento.PACIENTE_DESISTIO, usuarioPaciente(paciente(3L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("no es tuya");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
        verifyNoInteractions(validadorDeCancelacion);
    }

    // «El médico canceló» solo lo ponen la aprobación de una solicitud y la baja del médico (CancelacionPorBaja).
    @ParameterizedTest
    @EnumSource(value = Rol.class, names = {"RECEPCIONISTA", "ADMINISTRADOR"})
    @DisplayName("Recepción y el administrador no eligen «El médico canceló»: el médico pide la cancelación")
    void nadieEligeElMedicoCancelo(Rol rol) {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        lenient().when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        assertThatThrownBy(() -> reserva.cancelar(
                10L, MotivoCancelamiento.MEDICO_CANCELO, new Usuario("personal@ejemplo.com", "sin-uso", rol)))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("pide la cancelación desde su agenda");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    @Test
    @DisplayName("La recepción puede cancelar cualquier consulta, con el motivo que elige")
    void laRecepcionCancelaCualquierConsulta() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        reserva.cancelar(10L, MotivoCancelamiento.OTROS, recepcionista());

        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.CANCELADA);
        assertThat(consulta.getMotivo()).isEqualTo(MotivoCancelamiento.OTROS);
    }

    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Rol.class, names = {"RECEPCIONISTA", "ADMINISTRADOR"})
    @DisplayName("Recepción y el administrador no cancelan sin elegir el motivo")
    void sinMotivoRecepcionYElAdministradorNoCancelan(Rol rol) {
        var usuario = new Usuario("personal@ejemplo.com", "sin-uso", rol);

        assertThatThrownBy(() -> reserva.cancelar(10L, null, usuario))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Elige el motivo de la cancelación");
        verifyNoInteractions(consultaRepository, validadorDeCancelacion);
    }

    @Test
    @DisplayName("Si el validador rechaza la cancelación, la consulta sigue programada")
    void siElValidadorRechazaLaCancelacionSigueProgramada() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));
        doThrow(new ValidacionException("La consulta solo se puede cancelar con al menos 24 horas de anticipación."))
                .when(validadorDeCancelacion).validar(consulta);

        assertThatThrownBy(() -> reserva.cancelar(
                10L, MotivoCancelamiento.PACIENTE_DESISTIO, usuarioPaciente(paciente(2L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("24 horas");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    // ----- Atender -----

    @Test
    @DisplayName("Antes de la hora de la consulta, el médico asignado no puede marcarla como atendida")
    void elMedicoNoAtiendeAntesDeLaHora() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));
        // Las 9:59: falta un minuto para la consulta.
        reserva = reservaALas(LUNES_A_LAS_10.minusMinutes(1));

        assertThatThrownBy(() -> reserva.atender(10L, usuarioMedico(medico(1L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("Solo se puede marcar como atendida desde la hora de la consulta");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    @Test
    @DisplayName("A la hora justa de la consulta, el médico asignado ya puede marcarla como atendida")
    void elMedicoAtiendeALaHoraJusta() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));
        reserva = reservaALas(LUNES_A_LAS_10);

        reserva.atender(10L, usuarioMedico(medico(1L)));

        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.ATENDIDA);
    }

    @Test
    @DisplayName("Pasada la hora de la consulta, el médico asignado la marca como atendida")
    void elMedicoAsignadoAtiende() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        var detalle = reserva.atender(10L, usuarioMedico(medico(1L)));

        assertThat(detalle.estado()).isEqualTo(EstadoConsulta.ATENDIDA);
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.ATENDIDA);
    }

    @Test
    @DisplayName("Otro médico no puede atender una consulta que no es suya")
    void otroMedicoNoAtiende() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        assertThatThrownBy(() -> reserva.atender(10L, usuarioMedico(medico(4L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("Solo puedes atender consultas asignadas a ti");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    // ----- «No asistió» (docs/adr/0020) -----

    @Test
    @DisplayName("A las 10:29, el médico todavía no puede marcar que el paciente de las 10:00 no vino")
    void noAsistioAntesDeLaMediaHora() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));
        reserva = reservaALas(LUNES_A_LAS_10.plusMinutes(29));

        assertThatThrownBy(() -> reserva.marcarNoAsistio(10L, usuarioMedico(medico(1L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("«No asistió» se puede marcar desde 30 minutos después de la hora de la consulta");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    @Test
    @DisplayName("Desde las 10:30, el médico marca que el paciente de las 10:00 no vino")
    void noAsistioALaMediaHora() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));
        reserva = reservaALas(LUNES_A_LAS_10.plusMinutes(30));

        var detalle = reserva.marcarNoAsistio(10L, usuarioMedico(medico(1L)));

        assertThat(detalle.estado()).isEqualTo(EstadoConsulta.NO_ASISTIO);
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.NO_ASISTIO);
    }

    @Test
    @DisplayName("Otro médico no puede marcar «No asistió» en una consulta que no es suya")
    void otroMedicoNoMarcaNoAsistio() {
        var consulta = consultaProgramada(medico(1L), paciente(2L));
        when(consultaRepository.findById(10L)).thenReturn(Optional.of(consulta));

        assertThatThrownBy(() -> reserva.marcarNoAsistio(10L, usuarioMedico(medico(4L))))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Solo puedes marcar consultas asignadas a ti");
        assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    @Test
    @DisplayName("Una consulta atendida ya no se marca «No asistió», y una «No asistió» ya no se atiende")
    void unaMarcaNoSeCambiaPorLaOtra() {
        var atendida = consultaProgramada(medico(1L), paciente(2L));
        atendida.atender(LUNES_A_LAS_10);
        var noVino = consultaProgramada(medico(1L), paciente(2L));
        noVino.marcarNoAsistio(LUNES_A_LAS_10.plusMinutes(30));

        assertThatThrownBy(() -> atendida.marcarNoAsistio(LUNES_A_LAS_10.plusHours(1)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Solo se puede marcar «No asistió» en una consulta programada");
        assertThatThrownBy(() -> noVino.atender(LUNES_A_LAS_10.plusHours(1)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Solo se puede atender una consulta programada");
        assertThat(atendida.getEstado()).isEqualTo(EstadoConsulta.ATENDIDA);
        assertThat(noVino.getEstado()).isEqualTo(EstadoConsulta.NO_ASISTIO);
    }

    // ----- La agenda del médico -----

    // En la clínica es el lunes 16 de noviembre de 2026. Quien nació el 17 de noviembre de 1990 cumple 36 mañana: hoy
    // tiene 35. Si la edad se calculara con otro día que el del reloj de la clínica, saldría otra.
    @Test
    @DisplayName("La agenda dice la edad de cada paciente, con el día de hoy en Lima, y nada si no se sabe")
    void laAgendaDiceLaEdadDelPaciente() {
        var medico = medico(1L);
        var nacidoUnDiaDespues = new Paciente(2L, "Luis Pérez", true, null, null, null, null, null, null,
                LocalDate.of(1990, 11, 17));
        var sinFecha = paciente(3L);
        when(consultaRepository.buscarProgramadasDelMedico(1L, EstadoConsulta.PROGRAMADA)).thenReturn(List.of(
                consultaProgramada(medico, nacidoUnDiaDespues), consultaProgramada(medico, sinFecha)));

        var agenda = reserva.listarConsultasDelMedico(usuarioMedico(medico));

        assertThat(agenda).extracting(DatosDetalleConsultaMedico::pacienteEdad).containsExactly(35, null);
    }

    // La primera consulta tiene un pedido rechazado y otro nuevo: sale el nuevo, que es el que espera respuesta.
    @Test
    @DisplayName("La agenda dice, de cada consulta, el último pedido de cancelación del médico, y nada si no pidió")
    void laAgendaDiceElUltimoPedidoDeCancelacion() {
        var medico = medico(1L);
        var cuenta = usuarioMedico(medico);
        var conDosPedidos = new Consulta(10L, medico, paciente(2L), LUNES_A_LAS_10.plusDays(1), null,
                EstadoConsulta.PROGRAMADA);
        var conUnRechazo = new Consulta(11L, medico, paciente(3L), LUNES_A_LAS_10.plusDays(2), null,
                EstadoConsulta.PROGRAMADA);
        var sinPedidos = new Consulta(12L, medico, paciente(4L), LUNES_A_LAS_10.plusDays(3), null,
                EstadoConsulta.PROGRAMADA);
        when(consultaRepository.buscarProgramadasDelMedico(1L, EstadoConsulta.PROGRAMADA))
                .thenReturn(List.of(conDosPedidos, conUnRechazo, sinPedidos));
        var primero = rechazado(conDosPedidos, cuenta, "Ya hay otro médico de guardia", LUNES_A_LAS_10);
        var rechazo = rechazado(conUnRechazo, cuenta, "No hay quién te reemplace", LUNES_A_LAS_10.plusMinutes(5));
        var nuevo = new SolicitudDeCancelacion(conDosPedidos, "Me operan ese día", cuenta,
                LUNES_A_LAS_10.plusMinutes(10));
        when(solicitudRepository.findByConsultaIdInOrderByPedidaEnAscIdAsc(List.of(10L, 11L, 12L)))
                .thenReturn(List.of(primero, rechazo, nuevo));

        var agenda = reserva.listarConsultasDelMedico(cuenta);

        assertThat(agenda).extracting(DatosDetalleConsultaMedico::cancelacion).containsExactly(
                new DatosCancelacionPedida(EstadoSolicitudDeCancelacion.PENDIENTE, "Me operan ese día", null),
                new DatosCancelacionPedida(EstadoSolicitudDeCancelacion.RECHAZADA, "Tengo un congreso ese día",
                        "No hay quién te reemplace"),
                null);
    }

    // ----- Datos de prueba -----

    private static Medico medico(Long id) {
        return new Medico(id, true, "Dra. Ana Torres", null, null, null, Especialidad.CARDIOLOGIA, null);
    }

    private static Paciente paciente(Long id) {
        return new Paciente(id, "Luis Pérez", true, null, null, null, null, null, null, null);
    }

    private static Consulta consultaProgramada(Medico medico, Paciente paciente) {
        return new Consulta(10L, medico, paciente, LUNES_A_LAS_10, null, EstadoConsulta.PROGRAMADA);
    }

    private static Usuario usuarioPaciente(Paciente paciente) {
        var usuario = new Usuario("paciente@ejemplo.com", "sin-uso", Rol.PACIENTE);
        usuario.asignarPaciente(paciente);
        return usuario;
    }

    private static Usuario usuarioMedico(Medico medico) {
        var usuario = new Usuario("medico@ejemplo.com", "sin-uso", Rol.MEDICO);
        usuario.asignarMedico(medico);
        return usuario;
    }

    private static Usuario recepcionista() {
        return new Usuario("recepcion@ejemplo.com", "sin-uso", Rol.RECEPCIONISTA);
    }

    // Un pedido de cancelación del médico, que un administrador rechazó un minuto después con esa respuesta.
    private static SolicitudDeCancelacion rechazado(Consulta consulta, Usuario medico, String respuesta,
                                                    LocalDateTime pedidaEn) {
        var solicitud = new SolicitudDeCancelacion(consulta, "Tengo un congreso ese día", medico, pedidaEn);
        solicitud.rechazar(new Usuario("admin@ejemplo.com", "sin-uso", Rol.ADMINISTRADOR), respuesta,
                pedidaEn.plusMinutes(1));
        return solicitud;
    }

    // Lo que llega cuando la base rechaza la consulta por la regla con ese nombre: el error de Spring envuelve el de
    // Hibernate, que trae el nombre de la regla, y ese envuelve el de MySQL.
    private static DataIntegrityViolationException choqueConLaRegla(String regla) {
        var deMySQL = new SQLIntegrityConstraintViolationException("La consulta rompe la regla " + regla);
        return new DataIntegrityViolationException("could not execute statement",
                new ConstraintViolationException("could not execute statement", deMySQL, regla));
    }
}
