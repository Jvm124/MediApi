package com.voll.api.domain.paciente;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.usuario.EstadoUsuario;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.domain.usuario.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Optional;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Prueba PacienteService sin Spring ni base de datos: los repositorios y el cifrado son simulados con Mockito, y la
 * hora de la clínica es un reloj parado (Clock.fixed).
 * <ul>
 *     <li>La baja de un paciente (eliminar). La puede pedir un administrador o el mismo paciente. Desde BUG-05, la
 *     baja apaga la ficha y también da de baja la cuenta, si el paciente tiene una.</li>
 *     <li>El código con el que un paciente de mostrador activa su cuenta web (generarCodigoDeActivacion, BUG-11).
 *     Que el código se guarde de verdad en MySQL lo prueba ActivarCuentaConMySQLTest.</li>
 * </ul>
 */
@ExtendWith(MockitoExtension.class)
class PacienteServiceTest {

    private static final Long ID_PACIENTE = 2L;
    private static final String CORREO_PACIENTE = "paciente@ejemplo.com";
    // En la clínica son las 10:00 del 5 de diciembre de 2026.
    private static final LocalDateTime AHORA = LocalDateTime.of(2026, 12, 5, 10, 0);

    @Mock
    private PacienteRepository pacienteRepository;
    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private PasswordEncoder passwordEncoder;

    private PacienteService pacienteService;

    // Con la inyección por constructor (CAL-01), la prueba arma el servicio con piezas simuladas y con un reloj parado
    // en esa hora de Lima (SEC-07).
    @BeforeEach
    void crearServicio() {
        var reloj = Clock.fixed(AHORA.atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA);
        pacienteService = new PacienteService(pacienteRepository, usuarioRepository, passwordEncoder, reloj);
    }

    @Test
    @DisplayName("Si un administrador da de baja a un paciente, su cuenta también queda de baja (BUG-05)")
    void unAdministradorDaDeBajaAUnPaciente() {
        var paciente = paciente();
        var cuenta = cuentaDe(paciente, EstadoUsuario.ACTIVO);
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.findByPacienteId(ID_PACIENTE)).thenReturn(Optional.of(cuenta));

        pacienteService.eliminar(ID_PACIENTE, administrador());

        assertThat(paciente.getActivo()).isFalse();
        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
    }

    @Test
    @DisplayName("Si un paciente se da de baja a sí mismo, su cuenta también queda de baja (BUG-05)")
    void unPacienteSeDaDeBaja() {
        var paciente = paciente();
        // La cuenta de la sesión la carga el filtro de seguridad, fuera de la transacción, y sus cambios no se
        // guardarían. Por eso son dos objetos: el servicio tiene que dar de baja la que le devuelve el repositorio.
        var cuentaDeLaSesion = cuentaDe(paciente, EstadoUsuario.ACTIVO);
        var cuenta = cuentaDe(paciente, EstadoUsuario.ACTIVO);
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.findByPacienteId(ID_PACIENTE)).thenReturn(Optional.of(cuenta));

        pacienteService.eliminar(ID_PACIENTE, cuentaDeLaSesion);

        assertThat(paciente.getActivo()).isFalse();
        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
    }

    @Test
    @DisplayName("Un paciente de mostrador, sin cuenta, también se puede dar de baja")
    void unPacienteSinCuenta() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        // A findByPacienteId no se le prepara respuesta: Mockito devuelve Optional.empty(), o sea, no tiene cuenta.

        pacienteService.eliminar(ID_PACIENTE, administrador());

        assertThat(paciente.getActivo()).isFalse();
    }

    @Test
    @DisplayName("Si la cuenta del paciente ya estaba de baja, la baja no falla")
    void unPacienteConLaCuentaYaDeBaja() {
        var paciente = paciente();
        var cuenta = cuentaDe(paciente, EstadoUsuario.BAJA);
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.findByPacienteId(ID_PACIENTE)).thenReturn(Optional.of(cuenta));

        pacienteService.eliminar(ID_PACIENTE, administrador());

        assertThat(paciente.getActivo()).isFalse();
        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
    }

    // ----- El código para activar la cuenta web (BUG-11) -----
    // A existsByPacienteId y existsByCorreo no se les prepara respuesta salvo que la prueba lo diga: Mockito devuelve
    // false, o sea, el paciente no tiene cuenta y nadie usa su correo.

    @Test
    @DisplayName("Recepción genera el código de un paciente de mostrador: se guarda su huella y vence en 7 días")
    void generaElCodigo() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.encode(anyString())).thenReturn("huella-del-codigo");

        var codigo = pacienteService.generarCodigoDeActivacion(ID_PACIENTE);

        // 8 caracteres del alfabeto, que no tiene 0, O, 1, I ni L, en dos grupos de 4.
        assertThat(codigo.codigo()).matches("[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}");
        assertThat(codigo.correo()).isEqualTo(CORREO_PACIENTE);
        assertThat(codigo.vence()).isEqualTo(AHORA.plusDays(7));
        // Se cifra el código sin el guion, y en la ficha queda solo su huella.
        verify(passwordEncoder).encode(codigo.codigo().replace("-", ""));
        assertThat(paciente.getCodigoActivacion()).isEqualTo("huella-del-codigo");
        assertThat(paciente.getCodigoActivacionVence()).isEqualTo(AHORA.plusDays(7));
    }

    @Test
    @DisplayName("Generar otro código reemplaza al anterior")
    void otroCodigoReemplazaAlAnterior() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.encode(anyString())).thenReturn("huella-del-primero", "huella-del-segundo");

        var primero = pacienteService.generarCodigoDeActivacion(ID_PACIENTE);
        var segundo = pacienteService.generarCodigoDeActivacion(ID_PACIENTE);

        assertThat(segundo.codigo()).isNotEqualTo(primero.codigo());
        assertThat(paciente.getCodigoActivacion()).isEqualTo("huella-del-segundo");
    }

    @Test
    @DisplayName("Si el paciente ya tiene cuenta web, no se le genera un código")
    void noHayCodigoSiYaTieneCuenta() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.existsByPacienteId(ID_PACIENTE)).thenReturn(true);

        assertThatThrownBy(() -> pacienteService.generarCodigoDeActivacion(ID_PACIENTE))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Este paciente ya tiene cuenta web: puede entrar con su correo");
        assertThat(paciente.getCodigoActivacion()).isNull();
    }

    @Test
    @DisplayName("Si otra cuenta ya usa el correo del paciente, no se le genera un código")
    void noHayCodigoSiOtraCuentaUsaSuCorreo() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.existsByCorreo(CORREO_PACIENTE)).thenReturn(true);

        assertThatThrownBy(() -> pacienteService.generarCodigoDeActivacion(ID_PACIENTE))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("El correo de este paciente ya lo usa otra cuenta");
        assertThat(paciente.getCodigoActivacion()).isNull();
    }

    @Test
    @DisplayName("A un paciente suspendido o dado de baja no se le genera un código")
    void noHayCodigoParaUnPacienteInactivo() {
        var paciente = paciente();
        paciente.desactivar();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));

        assertThatThrownBy(() -> pacienteService.generarCodigoDeActivacion(ID_PACIENTE))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("El paciente está suspendido o dado de baja");
        assertThat(paciente.getCodigoActivacion()).isNull();
    }

    // Una ficha activa, con su correo y sin código de activación.
    private static Paciente paciente() {
        return new Paciente(ID_PACIENTE, "Luis Pérez", true, CORREO_PACIENTE, null, null, null, null, null);
    }

    private static Usuario cuentaDe(Paciente paciente, EstadoUsuario estado) {
        return new Usuario(11L, CORREO_PACIENTE, "sin-uso", Rol.PACIENTE, paciente, null, estado);
    }

    private static Usuario administrador() {
        return new Usuario("admin@ejemplo.com", "sin-uso", Rol.ADMINISTRADOR);
    }
}
