package com.voll.api.domain.paciente;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.CancelacionPorBaja;
import com.voll.api.domain.direccion.DatosDireccion;
import com.voll.api.domain.usuario.AutenticacionService;
import com.voll.api.domain.usuario.EstadoUsuario;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.UsuarioRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.mysql.MySQLContainer;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

/**
 * Prueba contra un MySQL real el código con el que un paciente de mostrador activa su cuenta web (BUG-11): que se
 * guarda como huella, y que con él el paciente crea su cuenta y entra con su correo y su contraseña. También que la
 * lista de recepción dice quién ya tiene cuenta web, y que recepción corrige el correo de quien todavía no la tiene
 * (docs/adr/0012).
 * Testcontainers arranca MySQL en Docker, Flyway aplica las migraciones (también la V10, que agrega las columnas del
 * código) y al terminar se descarta, así que tu base vollmed_api no se toca.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIf("sePuedeEjecutar")
class ActivarCuentaConMySQLTest {

    // En la clínica son las 10:00 del 5 de diciembre de 2026.
    private static final LocalDateTime AHORA = LocalDateTime.of(2026, 12, 5, 10, 0);
    // Luis Pérez, el paciente de mostrador de estas pruebas, y la contraseña que elige para su cuenta.
    private static final String DNI = "20000001";
    private static final String CORREO = "luis@ejemplo.com";
    private static final String CONTRASENIA = "Clave-de-prueba-1";
    // El correo de Luis bien escrito, si recepción tiene que corregirlo (docs/adr/0012).
    private static final String CORREO_CORREGIDO = "luis.perez@ejemplo.com";

    @TestConfiguration(proxyBeanMethods = false)
    // PacienteService pide CancelacionPorBaja, que cancela las consultas de quien se da de baja (docs/adr/0011).
    @Import({PacienteService.class, CancelacionPorBaja.class})
    static class Configuracion {

        @Bean
        @ServiceConnection
        MySQLContainer mysql() {
            // Es otro servidor, dentro de Docker: tu MySQL local no se toca.
            return new MySQLContainer("mysql:8.4");
        }

        // Un reloj parado, para saber cuándo vence el código.
        @Bean
        Clock reloj() {
            return Clock.fixed(AHORA.atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA);
        }

        // El código se cifra con BCrypt, como en la aplicación.
        @Bean
        PasswordEncoder passwordEncoder() {
            return new BCryptPasswordEncoder();
        }
    }

    // Sin Docker (por ejemplo, con Docker Desktop cerrado) estas pruebas se saltan en tu equipo.
    // En el CI (GitHub Actions define CI=true) se ejecutan siempre, para que no se salten sin avisar.
    static boolean sePuedeEjecutar() {
        return System.getenv("CI") != null || DockerClientFactory.instance().isDockerAvailable();
    }

    @Autowired
    private PacienteService pacienteService;

    @Autowired
    private PacienteRepository pacienteRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private EntityManager em;

    @Test
    @DisplayName("Recepción genera el código: MySQL guarda su huella BCrypt, nunca el código, y cuándo vence")
    void elCodigoSeGuardaComoHuella() {
        var id = pacienteService.registrarPorStaff(altaPorMostrador()).id();

        var codigo = pacienteService.generarCodigoDeActivacion(id);
        guardarYOlvidar();

        var paciente = pacienteRepository.findById(id).orElseThrow();
        var codigoSinGuion = codigo.codigo().replace("-", "");
        assertThat(paciente.getCodigoActivacion()).startsWith("$2").doesNotContain(codigoSinGuion);
        assertThat(passwordEncoder.matches(codigoSinGuion, paciente.getCodigoActivacion())).isTrue();
        assertThat(paciente.getCodigoActivacionVence()).isEqualTo(AHORA.plusDays(7));
    }

    @Test
    @DisplayName("Quien se registró en la web ya tiene cuenta: no se le genera un código")
    void quienSeRegistroEnLaWebNoRecibeCodigo() {
        var id = pacienteService.registrar(registroWeb()).id();

        assertThatThrownBy(() -> pacienteService.generarCodigoDeActivacion(id))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Este paciente ya tiene cuenta web: puede entrar con su correo");
    }

    @Test
    @DisplayName("Con el código, el paciente de mostrador crea su cuenta y entra con su correo y su contraseña")
    void activaSuCuentaYEntra() {
        var id = pacienteService.registrarPorStaff(altaPorMostrador()).id();
        var codigo = pacienteService.generarCodigoDeActivacion(id).codigo();
        guardarYOlvidar();

        var cuenta = activar(codigo);
        guardarYOlvidar();

        assertThat(cuenta.correo()).isEqualTo(CORREO);
        var usuario = usuarioRepository.findByPacienteId(id).orElseThrow();
        assertThat(usuario.getRol()).isEqualTo(Rol.PACIENTE);
        assertThat(usuario.getEstado()).isEqualTo(EstadoUsuario.ACTIVO);
        // Entra como en POST /login: Spring busca la cuenta por el correo y compara la contraseña con su huella.
        var login = new DaoAuthenticationProvider(new AutenticacionService(usuarioRepository));
        login.setPasswordEncoder(passwordEncoder);
        var sesion = login.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(CORREO, CONTRASENIA));
        assertThat(sesion.isAuthenticated()).isTrue();
        // El código sirve una sola vez: se borró de la ficha, y no se puede volver a usar.
        var paciente = pacienteRepository.findById(id).orElseThrow();
        assertThat(paciente.getCodigoActivacion()).isNull();
        assertThat(paciente.getCodigoActivacionVence()).isNull();
        assertThatThrownBy(() -> activar(codigo)).isInstanceOf(CodigoDeActivacionInvalidoException.class);
    }

    @Test
    @DisplayName("Si recepción genera otro código, el anterior deja de servir")
    void elCodigoAnteriorDejaDeServir() {
        var id = pacienteService.registrarPorStaff(altaPorMostrador()).id();
        var anterior = pacienteService.generarCodigoDeActivacion(id).codigo();
        var nuevo = pacienteService.generarCodigoDeActivacion(id).codigo();
        guardarYOlvidar();

        assertThatThrownBy(() -> activar(anterior)).isInstanceOf(CodigoDeActivacionInvalidoException.class);
        assertThat(activar(nuevo).correo()).isEqualTo(CORREO);
    }

    @Test
    @DisplayName("La lista de recepción dice quién ya tiene cuenta web: el de mostrador no, hasta que la activa")
    void laListaDiceQuienTieneCuentaWeb() {
        var deMostrador = pacienteService.registrarPorStaff(altaPorMostrador()).id();
        var deLaWeb = pacienteService.registrar(registroWeb()).id();
        var codigo = pacienteService.generarCodigoDeActivacion(deMostrador).codigo();
        guardarYOlvidar();

        assertThat(pacienteService.listar(null, PageRequest.of(0, 10)).getContent())
                .extracting(DatosListaPaciente::id, DatosListaPaciente::tieneCuentaWeb)
                .containsExactlyInAnyOrder(tuple(deMostrador, false), tuple(deLaWeb, true));

        activar(codigo);
        guardarYOlvidar();

        assertThat(pacienteService.listar(null, PageRequest.of(0, 10)).getContent())
                .extracting(DatosListaPaciente::id, DatosListaPaciente::tieneCuentaWeb)
                .containsExactlyInAnyOrder(tuple(deMostrador, true), tuple(deLaWeb, true));
    }

    @Test
    @DisplayName("Si recepción corrige el correo antes de que active su cuenta, la cuenta usa el correo corregido")
    void laCuentaUsaElCorreoCorregido() {
        var id = pacienteService.registrarPorStaff(altaPorMostrador()).id();
        var codigo = pacienteService.generarCodigoDeActivacion(id).codigo();
        pacienteService.corregirCorreo(id, new DatosCorregirCorreo(CORREO_CORREGIDO));
        guardarYOlvidar();

        assertThat(activar(codigo).correo()).isEqualTo(CORREO_CORREGIDO);
        guardarYOlvidar();

        assertThat(usuarioRepository.findByPacienteId(id).orElseThrow().getCorreo()).isEqualTo(CORREO_CORREGIDO);
        // Ya tiene cuenta: desde ahora, su correo no se cambia desde recepción.
        assertThatThrownBy(() -> pacienteService.corregirCorreo(id, new DatosCorregirCorreo(CORREO)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Este paciente ya tiene cuenta web: su correo no se cambia desde recepción");
    }

    @Test
    @DisplayName("No se corrige al correo de otro paciente, pero el suyo se puede reescribir")
    void noSeCorrigeAlCorreoDeOtroPaciente() {
        var id = pacienteService.registrarPorStaff(altaPorMostrador()).id();
        pacienteService.registrar(registroWeb());
        guardarYOlvidar();

        assertThatThrownBy(() -> pacienteService.corregirCorreo(id, new DatosCorregirCorreo("carmen@ejemplo.com")))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Ya existe un paciente con ese correo");
        // Su propio correo, aunque cambie una mayúscula, no choca con su propia ficha.
        pacienteService.corregirCorreo(id, new DatosCorregirCorreo("Luis@ejemplo.com"));
        guardarYOlvidar();

        assertThat(pacienteRepository.findById(id).orElseThrow().getEmail()).isEqualTo("Luis@ejemplo.com");
    }

    // Luis activa su cuenta con ese código, como lo haría desde la página de activación.
    private DatosCuentaActivada activar(String codigo) {
        return pacienteService.activarCuenta(new DatosActivarCuenta(DNI, codigo, CONTRASENIA));
    }

    // Escribe los cambios en MySQL y vacía la memoria de JPA: lo que venga después se vuelve a leer de la base.
    private void guardarYOlvidar() {
        em.flush();
        em.clear();
    }

    private static DatosRegistroPacientePorStaff altaPorMostrador() {
        return new DatosRegistroPacientePorStaff("Luis Pérez", "987654321", DNI, LocalDate.of(1990, 3, 12), CORREO,
                direccion());
    }

    private static DatosRegistroPaciente registroWeb() {
        return new DatosRegistroPaciente("Carmen Díaz", "carmen@ejemplo.com", "987654322", "20000002",
                LocalDate.of(1985, 7, 28), direccion(), CONTRASENIA);
    }

    private static DatosDireccion direccion() {
        return new DatosDireccion("Calle 1", null, null, "Centro", "Lima", "15001", "Lima");
    }
}
