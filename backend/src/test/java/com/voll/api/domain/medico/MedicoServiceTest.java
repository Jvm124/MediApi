package com.voll.api.domain.medico;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.CancelacionPorBaja;
import com.voll.api.domain.consulta.ConsultaRepository;
import com.voll.api.domain.consulta.EstadoConsulta;
import com.voll.api.domain.direccion.DatosDireccion;
import com.voll.api.domain.direccion.Direccion;
import com.voll.api.domain.usuario.EstadoUsuario;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.domain.usuario.UsuarioRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Prueba la baja de un médico desde «Médicos activos» (MedicoService.eliminar) y su edición (MedicoService.actualizar,
 * docs/adr/0022), sin Spring ni base de datos: los repositorios son simulados con Mockito. Desde BUG-05, la baja
 * apaga la ficha y también da de baja la cuenta.
 */
@ExtendWith(MockitoExtension.class)
class MedicoServiceTest {

    private static final Long ID_MEDICO = 1L;
    private static final DatosDireccion DIRECCION_NUEVA =
            new DatosDireccion("Jr. Huallaga", "320", "Dpto. 402", "Cercado de Lima", "Lima", "15001", "Lima");

    @Mock
    private MedicoRepository medicoRepository;
    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private PasswordEncoder passwordEncoder; // MedicoService lo pide en su constructor; estas pruebas no lo usan
    @Mock
    private CancelacionPorBaja cancelacionPorBaja;
    @Mock
    private ConsultaRepository consultaRepository;

    @InjectMocks
    private MedicoService medicoService;

    @Test
    @DisplayName("Dar de baja a un médico también da de baja su cuenta")
    void darDeBajaAUnMedico() {
        var medico = medico(true);
        var cuenta = cuentaDe(medico, EstadoUsuario.ACTIVO);
        when(medicoRepository.findById(ID_MEDICO)).thenReturn(Optional.of(medico));
        when(usuarioRepository.findByMedicoId(ID_MEDICO)).thenReturn(Optional.of(cuenta));

        medicoService.eliminar(ID_MEDICO);

        assertThat(medico.getActivo()).isFalse();
        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
        // Sus consultas futuras se cancelan (docs/adr/0011).
        verify(cancelacionPorBaja).deMedico(ID_MEDICO);
    }

    @Test
    @DisplayName("Si la cuenta del médico ya estaba de baja, la baja no falla (BUG-05)")
    void darDeBajaAUnMedicoConLaCuentaYaDeBaja() {
        // Antes de BUG-05 pasaba así: el administrador daba de baja la cuenta en el panel de usuarios y la ficha
        // seguía activa. Al darlo de baja después en «Médicos activos», salía un error y no se guardaba nada.
        var medico = medico(true);
        var cuenta = cuentaDe(medico, EstadoUsuario.BAJA);
        when(medicoRepository.findById(ID_MEDICO)).thenReturn(Optional.of(medico));
        when(usuarioRepository.findByMedicoId(ID_MEDICO)).thenReturn(Optional.of(cuenta));

        medicoService.eliminar(ID_MEDICO);

        assertThat(medico.getActivo()).isFalse();
        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
    }

    @Test
    @DisplayName("Un médico sin cuenta también se puede dar de baja")
    void darDeBajaAUnMedicoSinCuenta() {
        var medico = medico(true);
        when(medicoRepository.findById(ID_MEDICO)).thenReturn(Optional.of(medico));
        // A findByMedicoId no se le prepara respuesta: Mockito devuelve Optional.empty(), o sea, no tiene cuenta.

        medicoService.eliminar(ID_MEDICO);

        assertThat(medico.getActivo()).isFalse();
    }

    @Test
    @DisplayName("Un médico suspendido o dado de baja no se vuelve a dar de baja")
    void darDeBajaAUnMedicoInactivo() {
        when(medicoRepository.findById(ID_MEDICO)).thenReturn(Optional.of(medico(false)));

        assertThatThrownBy(() -> medicoService.eliminar(ID_MEDICO))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("El médico está suspendido o dado de baja");
        verifyNoInteractions(usuarioRepository, cancelacionPorBaja);
    }

    // Editar un médico (docs/adr/0022).

    @Test
    @DisplayName("El administrador corrige el nombre, el teléfono y la dirección de un médico")
    void elAdministradorCorrigeLosDatos() {
        var medico = medicoConDireccion();
        when(medicoRepository.findById(ID_MEDICO)).thenReturn(Optional.of(medico));

        var datos = new DatosActualizarMedico("  Ana Torres Ríos ", "912345678", Especialidad.CARDIOLOGIA,
                DIRECCION_NUEVA);

        var detalle = medicoService.actualizar(ID_MEDICO, datos);

        assertThat(medico.getNombre()).isEqualTo("Ana Torres Ríos");
        assertThat(medico.getTelefono()).isEqualTo("912345678");
        assertThat(medico.getDireccion().getCalle()).isEqualTo("Jr. Huallaga");
        assertThat(medico.getDireccion().getCodigo_postal()).isEqualTo("15001");
        assertThat(detalle.nombre()).isEqualTo("Ana Torres Ríos");
        // Con la misma especialidad, no hace falta mirar sus consultas.
        verifyNoInteractions(consultaRepository);
    }

    @Test
    @DisplayName("Sin consultas programadas, la especialidad se puede corregir")
    void cambiaLaEspecialidadSinConsultasProgramadas() {
        var medico = medicoConDireccion();
        when(medicoRepository.findById(ID_MEDICO)).thenReturn(Optional.of(medico));
        when(consultaRepository.existsByMedicoIdAndEstado(ID_MEDICO, EstadoConsulta.PROGRAMADA)).thenReturn(false);

        medicoService.actualizar(ID_MEDICO, datosCon(Especialidad.DERMATOLOGIA));

        assertThat(medico.getEspecialidad()).isEqualTo(Especialidad.DERMATOLOGIA);
    }

    @Test
    @DisplayName("Con consultas programadas, la especialidad no cambia, y no se guarda nada")
    void noCambiaLaEspecialidadConConsultasProgramadas() {
        var medico = medicoConDireccion();
        when(medicoRepository.findById(ID_MEDICO)).thenReturn(Optional.of(medico));
        when(consultaRepository.existsByMedicoIdAndEstado(ID_MEDICO, EstadoConsulta.PROGRAMADA)).thenReturn(true);

        assertThatThrownBy(() -> medicoService.actualizar(ID_MEDICO, datosCon(Especialidad.DERMATOLOGIA)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("No se puede cambiar la especialidad mientras el médico tenga consultas programadas");
        // Tampoco cambia lo demás: el nombre sigue como estaba.
        assertThat(medico.getEspecialidad()).isEqualTo(Especialidad.CARDIOLOGIA);
        assertThat(medico.getNombre()).isEqualTo("Dra. Ana Torres");
    }

    @Test
    @DisplayName("Un médico suspendido o dado de baja no se edita")
    void noSeEditaAUnMedicoInactivo() {
        when(medicoRepository.findById(ID_MEDICO)).thenReturn(Optional.of(medico(false)));

        assertThatThrownBy(() -> medicoService.actualizar(ID_MEDICO, datosCon(Especialidad.DERMATOLOGIA)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("El médico está suspendido o dado de baja");
        verifyNoInteractions(consultaRepository);
    }

    private static DatosActualizarMedico datosCon(Especialidad especialidad) {
        return new DatosActualizarMedico("Ana Torres Ríos", "912345678", especialidad, DIRECCION_NUEVA);
    }

    private static Medico medicoConDireccion() {
        var direccion = new Direccion("Av. Arequipa", "100", null, "Miraflores", "Lima", "15074", "Lima");
        return new Medico(ID_MEDICO, true, "Dra. Ana Torres", "ana.torres@ejemplo.com", "987654321", "40123456",
                Especialidad.CARDIOLOGIA, direccion);
    }

    private static Medico medico(boolean activo) {
        return new Medico(ID_MEDICO, activo, "Dra. Ana Torres", null, null, null, Especialidad.CARDIOLOGIA, null);
    }

    private static Usuario cuentaDe(Medico medico, EstadoUsuario estado) {
        return new Usuario(10L, "medico@ejemplo.com", "sin-uso", Rol.MEDICO, null, medico, estado);
    }
}
