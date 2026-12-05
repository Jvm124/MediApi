package com.voll.api.domain.paciente;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.direccion.DatosDireccion;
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
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.mysql.MySQLContainer;

import java.time.Clock;
import java.time.LocalDateTime;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Prueba contra un MySQL real el código con el que un paciente de mostrador activa su cuenta web (BUG-11).
 * Testcontainers arranca MySQL en Docker, Flyway aplica las migraciones (también la V10, que agrega las columnas del
 * código) y al terminar se descarta, así que tu base vollmed_api no se toca.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIf("sePuedeEjecutar")
class ActivarCuentaConMySQLTest {

    // En la clínica son las 10:00 del 5 de diciembre de 2026.
    private static final LocalDateTime AHORA = LocalDateTime.of(2026, 12, 5, 10, 0);

    @TestConfiguration(proxyBeanMethods = false)
    @Import(PacienteService.class)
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

    // Escribe los cambios en MySQL y vacía la memoria de JPA: lo que venga después se vuelve a leer de la base.
    private void guardarYOlvidar() {
        em.flush();
        em.clear();
    }

    private static DatosRegistroPacientePorStaff altaPorMostrador() {
        return new DatosRegistroPacientePorStaff("Luis Pérez", "987654321", "20000001", "luis@ejemplo.com",
                direccion());
    }

    private static DatosRegistroPaciente registroWeb() {
        return new DatosRegistroPaciente("Carmen Díaz", "carmen@ejemplo.com", "987654322", "20000002", direccion(),
                "Clave-de-prueba-1");
    }

    private static DatosDireccion direccion() {
        return new DatosDireccion("Calle 1", null, null, "Centro", "Lima", "15001", "Lima");
    }
}
