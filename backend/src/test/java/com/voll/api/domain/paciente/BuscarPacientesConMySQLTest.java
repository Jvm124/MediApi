package com.voll.api.domain.paciente;

import com.voll.api.domain.direccion.Direccion;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.mysql.MySQLContainer;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Prueba contra un MySQL real la búsqueda de recepción (docs/adr/0018). Dos cosas que un repositorio simulado no
 * puede probar: que las tildes y las mayúsculas no importan, porque la tabla compara con la intercalación
 * utf8mb4_0900_ai_ci de MySQL, y que % y _ se buscan tal cual, sin ser comodines de LIKE.
 * Testcontainers arranca MySQL en Docker, Flyway aplica las migraciones y al terminar se descarta, así que tu base
 * vollmed_api no se toca.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIf("sePuedeEjecutar")
class BuscarPacientesConMySQLTest {

    // Como la pide recepción: la primera página, por nombre y luego por id.
    private static final Pageable PRIMERA_PAGINA = PageRequest.of(0, 10, Sort.by("nombre", "id"));

    @TestConfiguration(proxyBeanMethods = false)
    static class Configuracion {

        @Bean
        @ServiceConnection
        MySQLContainer mysql() {
            // Es otro servidor, dentro de Docker: tu MySQL local no se toca.
            return new MySQLContainer("mysql:8.4");
        }
    }

    // Sin Docker (por ejemplo, con Docker Desktop cerrado) estas pruebas se saltan en tu equipo.
    // En el CI (GitHub Actions define CI=true) se ejecutan siempre, para que no se salten sin avisar.
    static boolean sePuedeEjecutar() {
        return System.getenv("CI") != null || DockerClientFactory.instance().isDockerAvailable();
    }

    @Autowired
    private PacienteRepository pacienteRepository;

    // Tres pacientes activos y una dada de baja, que no debe salir nunca. Cada prueba los guarda en su propia
    // transacción, que se deshace al terminar.
    @BeforeEach
    void guardarPacientes() {
        guardar("Luis Pérez", "41234567", "luis@ejemplo.com", true);
        guardar("Ana Núñez", "42345678", "ana@ejemplo.com", true);
        guardar("Carmen Díaz", "51234567", "carmen@ejemplo.com", true);
        guardar("María Pérez", "41239999", "maria@ejemplo.com", false);
    }

    @ParameterizedTest(name = "«{0}»")
    @ValueSource(strings = {"perez", "PÉREZ", "Pérez", "luis pe"})
    @DisplayName("El nombre se encuentra sin importar tildes ni mayúsculas, y la paciente de baja no sale")
    void sinTildesNiMayusculas(String texto) {
        assertThat(porNombre(texto)).containsExactly("Luis Pérez");
    }

    @Test
    @DisplayName("La ñ también se encuentra escrita con n: «nunez» encuentra a «Ana Núñez»")
    void laEnieConN() {
        assertThat(porNombre("nunez")).containsExactly("Ana Núñez");
    }

    @ParameterizedTest(name = "«{0}»")
    @ValueSource(strings = {"%", "_", "P%z"})
    @DisplayName("% y _ se buscan tal cual: no son comodines que traigan a todos")
    void sinComodines(String texto) {
        assertThat(porNombre(texto)).isEmpty();
    }

    @Test
    @DisplayName("El DNI se busca por su comienzo, por nombre, y sin la paciente de baja")
    void elDniPorSuComienzo() {
        assertThat(porDni("4123")).containsExactly("Luis Pérez");
        assertThat(porDni("4")).containsExactly("Ana Núñez", "Luis Pérez");
        // 1234 está en medio de dos DNI, pero ninguno empieza así.
        assertThat(porDni("1234")).isEmpty();
    }

    private List<String> porNombre(String texto) {
        return nombres(pacienteRepository.findAllByActivoTrueAndNombreContainingIgnoreCase(texto, PRIMERA_PAGINA));
    }

    private List<String> porDni(String texto) {
        return nombres(pacienteRepository.findAllByActivoTrueAndDocumentoStartingWith(texto, PRIMERA_PAGINA));
    }

    private static List<String> nombres(Page<Paciente> pagina) {
        return pagina.map(Paciente::getNombre).toList();
    }

    private void guardar(String nombre, String dni, String correo, boolean activo) {
        var direccion = new Direccion("Av. Arequipa", "1200", null, "Miraflores", "Lima", "15074", "Lima");
        pacienteRepository.save(
                new Paciente(null, nombre, activo, correo, "987654321", dni, direccion, null, null, null));
    }
}
