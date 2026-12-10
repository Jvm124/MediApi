package com.voll.api.domain.consulta;

import com.voll.api.domain.medico.Especialidad;
import com.voll.api.domain.medico.Medico;
import com.voll.api.domain.paciente.Paciente;
import com.voll.api.domain.usuario.EstadoUsuario;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Prueba CancelacionPorBaja (docs/adr/0011) sin Spring ni base de datos: el repositorio es simulado con Mockito, y
 * la hora de la clínica es un reloj parado. Que la base devuelva solo las consultas programadas que todavía no
 * llegan lo prueba ConsultasAlDarDeBajaConMySQLTest, contra un MySQL de verdad.
 */
@ExtendWith(MockitoExtension.class)
class CancelacionPorBajaTest {

    private static final LocalDateTime AHORA = LocalDateTime.of(2026, 12, 7, 9, 0);
    private static final Long ID_MEDICO = 1L;
    private static final Long ID_PACIENTE = 2L;

    @Mock
    private ConsultaRepository consultaRepository;

    private CancelacionPorBaja cancelacion;

    @BeforeEach
    void crearServicio() {
        var reloj = Clock.fixed(AHORA.atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA);
        cancelacion = new CancelacionPorBaja(consultaRepository, reloj);
    }

    @Test
    @DisplayName("Las consultas futuras de un médico se cancelan con «el médico canceló»")
    void lasDeUnMedico() {
        var consultas = List.of(programadaParaManiana(), programadaParaManiana());
        when(consultaRepository.findByMedicoIdAndEstadoAndFechaAfter(ID_MEDICO, EstadoConsulta.PROGRAMADA, AHORA))
                .thenReturn(consultas);

        cancelacion.deMedico(ID_MEDICO);

        assertThat(consultas).allSatisfy(consulta -> {
            assertThat(consulta.getEstado()).isEqualTo(EstadoConsulta.CANCELADA);
            assertThat(consulta.getMotivo()).isEqualTo(MotivoCancelamiento.MEDICO_CANCELO);
        });
    }

    @Test
    @DisplayName("Las consultas futuras de un paciente se cancelan con «el paciente desistió»")
    void lasDeUnPaciente() {
        var consultas = List.of(programadaParaManiana());
        when(consultaRepository.findByPacienteIdAndEstadoAndFechaAfter(ID_PACIENTE, EstadoConsulta.PROGRAMADA, AHORA))
                .thenReturn(consultas);

        cancelacion.dePaciente(ID_PACIENTE);

        assertThat(consultas.getFirst().getEstado()).isEqualTo(EstadoConsulta.CANCELADA);
        assertThat(consultas.getFirst().getMotivo()).isEqualTo(MotivoCancelamiento.PACIENTE_DESISTIO);
    }

    @Test
    @DisplayName("Con la cuenta de un médico, busca las consultas de su ficha desde ahora")
    void conLaCuentaDeUnMedico() {
        var medico = new Medico(ID_MEDICO, false, "Dra. Ana Torres", null, null, null, Especialidad.CARDIOLOGIA, null);
        var cuenta = new Usuario(10L, "medico@ejemplo.com", "sin-uso", Rol.MEDICO, null, medico,
                EstadoUsuario.SUSPENDIDO);

        cancelacion.deLaFichaDe(cuenta);

        verify(consultaRepository).findByMedicoIdAndEstadoAndFechaAfter(ID_MEDICO, EstadoConsulta.PROGRAMADA, AHORA);
    }

    @Test
    @DisplayName("Con la cuenta de un paciente, busca las consultas de su ficha desde ahora")
    void conLaCuentaDeUnPaciente() {
        var paciente = new Paciente(ID_PACIENTE, "Luis Pérez", false, "paciente@ejemplo.com",
                null, null, null, null, null, null);
        var cuenta = new Usuario(11L, "paciente@ejemplo.com", "sin-uso", Rol.PACIENTE, paciente, null,
                EstadoUsuario.BAJA);

        cancelacion.deLaFichaDe(cuenta);

        verify(consultaRepository)
                .findByPacienteIdAndEstadoAndFechaAfter(ID_PACIENTE, EstadoConsulta.PROGRAMADA, AHORA);
    }

    @Test
    @DisplayName("La cuenta de recepción no tiene ficha: no se busca ninguna consulta")
    void conUnaCuentaSinFicha() {
        cancelacion.deLaFichaDe(new Usuario("recepcion@ejemplo.com", "sin-uso", Rol.RECEPCIONISTA));

        verifyNoInteractions(consultaRepository);
    }

    private static Consulta programadaParaManiana() {
        return new Consulta(null, null, AHORA.plusDays(1));
    }
}
