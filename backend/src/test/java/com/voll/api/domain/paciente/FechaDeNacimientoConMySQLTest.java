package com.voll.api.domain.paciente;

import com.voll.api.domain.direccion.Direccion;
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
import org.testcontainers.DockerClientFactory;
import org.testcontainers.mysql.MySQLContainer;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Prueba contra un MySQL real la columna fecha_nacimiento de la migración V11 (docs/adr/0019). La app no crea las
 * tablas (ddl-auto=none), así que si el nombre de la columna en Paciente no coincidiera con el de la migración, solo
 * una base real lo descubre. También prueba que la fecha vuelve tal cual, sin correrse un día por la zona horaria, y
 * que un paciente registrado antes de V11 queda sin fecha hasta que la completa.
 * Testcontainers arranca MySQL en Docker, Flyway aplica las migraciones y al terminar se descarta, así que tu base
 * vollmed_api no se toca.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIf("sePuedeEjecutar")
class FechaDeNacimientoConMySQLTest {

    private static final LocalDate DOCE_DE_MARZO_DE_1990 = LocalDate.of(1990, 3, 12);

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

    @Autowired
    private EntityManager em;

    @Test
    @DisplayName("La fecha se guarda en la columna fecha_nacimiento y vuelve igual, sin correrse un día")
    void laFechaVuelveIgual() {
        var id = guardar("41234567", DOCE_DE_MARZO_DE_1990);
        guardarYOlvidar();

        assertThat(pacienteRepository.findById(id).orElseThrow().getFechaNacimiento())
                .isEqualTo(DOCE_DE_MARZO_DE_1990);
        // Lo que dice la columna, leído con SQL, sin pasar por la entidad.
        assertThat(em.createNativeQuery("SELECT CAST(fecha_nacimiento AS CHAR) FROM pacientes WHERE id = ?1")
                .setParameter(1, id)
                .getSingleResult())
                .isEqualTo("1990-03-12");
    }

    @Test
    @DisplayName("Un paciente de antes de V11 no tiene fecha: la completa una vez y queda guardada")
    void elPacienteDeAntesLaCompleta() {
        var id = guardar("42345678", null);
        guardarYOlvidar();
        var paciente = pacienteRepository.findById(id).orElseThrow();
        assertThat(paciente.getFechaNacimiento()).isNull();

        // Como en el servicio: sin save(), JPA ve el cambio en la ficha y lo escribe al terminar.
        paciente.completarFechaDeNacimiento(DOCE_DE_MARZO_DE_1990);
        guardarYOlvidar();

        assertThat(pacienteRepository.findById(id).orElseThrow().getFechaNacimiento())
                .isEqualTo(DOCE_DE_MARZO_DE_1990);
    }

    private Long guardar(String dni, LocalDate fechaNacimiento) {
        var direccion = new Direccion("Av. Arequipa", "1200", null, "Miraflores", "Lima", "15074", "Lima");
        return pacienteRepository.save(new Paciente(null, "Luis Pérez", true, "luis@ejemplo.com", "987654321", dni,
                direccion, null, null, fechaNacimiento)).getId();
    }

    // Escribe los cambios en MySQL y vacía la memoria de JPA: lo que venga después se vuelve a leer de la base.
    private void guardarYOlvidar() {
        em.flush();
        em.clear();
    }
}
