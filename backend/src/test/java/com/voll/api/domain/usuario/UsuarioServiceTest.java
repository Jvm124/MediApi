package com.voll.api.domain.usuario;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.CancelacionPorBaja;
import com.voll.api.domain.medico.Especialidad;
import com.voll.api.domain.medico.Medico;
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
 * Prueba lo que hace el panel de usuarios del administrador con una cuenta (suspender, dar de baja y reactivar), sin
 * Spring ni base de datos: los repositorios son simulados con Mockito. Desde docs/adr/0011, suspender o dar de baja
 * también cancela las consultas futuras de su ficha (CancelacionPorBaja, que tiene sus propias pruebas).
 */
@ExtendWith(MockitoExtension.class)
class UsuarioServiceTest {

    private static final Long ID_CUENTA = 10L;
    private static final Long ID_ADMINISTRADOR = 1L;

    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private PasswordEncoder passwordEncoder; // UsuarioService lo pide en su constructor; estas pruebas no lo usan
    @Mock
    private CancelacionPorBaja cancelacionPorBaja;

    @InjectMocks
    private UsuarioService usuarioService;

    @Test
    @DisplayName("Suspender a un médico apaga su ficha y cancela sus consultas futuras")
    void suspenderAUnMedico() {
        var cuenta = cuentaDeUnMedico(EstadoUsuario.ACTIVO);
        when(usuarioRepository.findById(ID_CUENTA)).thenReturn(Optional.of(cuenta));

        usuarioService.suspender(ID_CUENTA, administrador());

        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.SUSPENDIDO);
        assertThat(cuenta.getMedico().getActivo()).isFalse();
        verify(cancelacionPorBaja).deLaFichaDe(cuenta);
    }

    @Test
    @DisplayName("Dar de baja una cuenta suspendida también cancela sus consultas futuras")
    void darDeBajaUnaCuentaSuspendida() {
        var cuenta = cuentaDeUnMedico(EstadoUsuario.SUSPENDIDO);
        when(usuarioRepository.findById(ID_CUENTA)).thenReturn(Optional.of(cuenta));

        usuarioService.darDeBaja(ID_CUENTA, administrador());

        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
        verify(cancelacionPorBaja).deLaFichaDe(cuenta);
    }

    @Test
    @DisplayName("Reactivar no devuelve las consultas canceladas: el paciente reserva otra vez")
    void reactivarNoTocaLasConsultas() {
        var cuenta = cuentaDeUnMedico(EstadoUsuario.SUSPENDIDO);
        when(usuarioRepository.findById(ID_CUENTA)).thenReturn(Optional.of(cuenta));

        usuarioService.reactivar(ID_CUENTA, administrador());

        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.ACTIVO);
        verifyNoInteractions(cancelacionPorBaja);
    }

    @Test
    @DisplayName("Si el administrador intenta suspender su propia cuenta, no se suspende ni se cancela nada")
    void suspenderLaPropiaCuenta() {
        assertThatThrownBy(() -> usuarioService.suspender(ID_ADMINISTRADOR, administrador()))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("No puedes suspender tu propia cuenta");
        verifyNoInteractions(usuarioRepository, cancelacionPorBaja);
    }

    private static Usuario cuentaDeUnMedico(EstadoUsuario estado) {
        var activo = estado == EstadoUsuario.ACTIVO;
        var medico = new Medico(2L, activo, "Dra. Ana Torres", null, null, null, Especialidad.CARDIOLOGIA, null);
        return new Usuario(ID_CUENTA, "medico@ejemplo.com", "sin-uso", Rol.MEDICO, null, medico, estado);
    }

    private static Usuario administrador() {
        return new Usuario(ID_ADMINISTRADOR, "admin@ejemplo.com", "sin-uso", Rol.ADMINISTRADOR, null, null,
                EstadoUsuario.ACTIVO);
    }
}
