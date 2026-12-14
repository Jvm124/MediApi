package com.voll.api.domain.medico;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.Consulta;
import com.voll.api.domain.consulta.ConsultaRepository;
import com.voll.api.domain.consulta.MotivoCancelamiento;
import com.voll.api.domain.direccion.DatosDireccion;
import com.voll.api.domain.paciente.DatosRegistroPaciente;
import com.voll.api.domain.paciente.Paciente;
import com.voll.api.domain.paciente.PacienteRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.mysql.MySQLContainer;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Corrige los datos de un médico en la aplicación completa, con MySQL en Docker (Testcontainers), y mira en la base
 * qué quedó (docs/adr/0022). Comprueba lo que MedicoServiceTest no puede: que la base encuentre las consultas
 * programadas de ese médico, y solo esas.
 */
@SpringBootTest(properties = {
        "api.security.token.secret=secreto-solo-para-pruebas-de-32-bytes-o-mas",
        // Sin admin inicial, como en AplicacionCompletaConMySQLTest.
        "api.admin.correo=",
        "api.admin.contrasenia="
})
@EnabledIf("sePuedeEjecutar")
class EditarMedicoConMySQLTest {

    @TestConfiguration(proxyBeanMethods = false)
    static class Configuracion {
        @Bean
        @ServiceConnection
        MySQLContainer mysql() {
            // Es otro servidor, dentro de Docker: tu MySQL local no se toca.
            return new MySQLContainer("mysql:8.4");
        }
    }

    // Como en AplicacionCompletaConMySQLTest: sin Docker se salta en tu equipo, y en el CI se ejecuta siempre.
    static boolean sePuedeEjecutar() {
        return System.getenv("CI") != null || DockerClientFactory.instance().isDockerAvailable();
    }

    private static final LocalDateTime EN_EL_FUTURO = LocalDateTime.of(2030, 1, 7, 10, 0);
    private static final LocalDateTime EN_EL_PASADO = LocalDateTime.of(2020, 1, 6, 10, 0);

    @Autowired
    private MedicoService medicoService;
    @Autowired
    private MedicoRepository medicoRepository;
    @Autowired
    private PacienteRepository pacienteRepository;
    @Autowired
    private ConsultaRepository consultaRepository;

    @Test
    @DisplayName("Con una consulta programada, la especialidad no cambia, y los demás datos sí")
    void conUnaConsultaProgramada() {
        var medico = guardarMedico("Ana Torres", "ana.torres@ejemplo.com", "10000201");
        var paciente = guardarPaciente("Luis Prado", "luis.prado@ejemplo.com", "20000201");
        consultaRepository.save(new Consulta(medico, paciente, EN_EL_FUTURO));

        assertThatThrownBy(() -> medicoService.actualizar(medico.getId(),
                datos("Ana Torres Ríos", Especialidad.DERMATOLOGIA)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("No se puede cambiar la especialidad mientras el médico tenga consultas programadas");
        // Nada cambió: ni la especialidad ni el nombre, que venía en el mismo pedido.
        assertThat(enLaBase(medico).getEspecialidad()).isEqualTo(Especialidad.CARDIOLOGIA);
        assertThat(enLaBase(medico).getNombre()).isEqualTo("Ana Torres");

        // Con la misma especialidad, lo demás se guarda, y el nombre, sin los espacios de los lados.
        medicoService.actualizar(medico.getId(), datos("  Ana Torres Ríos ", Especialidad.CARDIOLOGIA));

        var corregido = enLaBase(medico);
        assertThat(corregido.getNombre()).isEqualTo("Ana Torres Ríos");
        assertThat(corregido.getTelefono()).isEqualTo("987650000");
        assertThat(corregido.getDireccion().getCalle()).isEqualTo("Jr. Huallaga");
        assertThat(corregido.getEspecialidad()).isEqualTo(Especialidad.CARDIOLOGIA);
    }

    @Test
    @DisplayName("Las consultas atendidas, las de «No asistió», las canceladas y las de otro médico no lo impiden")
    void sinConsultasProgramadasPropias() {
        var medico = guardarMedico("Rosa Quispe", "rosa.quispe@ejemplo.com", "10000202");
        var otroMedico = guardarMedico("Carlos Díaz", "carlos.diaz@ejemplo.com", "10000203");
        var paciente = guardarPaciente("Marta Ríos", "marta.rios@ejemplo.com", "20000202");
        var atendida = new Consulta(medico, paciente, EN_EL_PASADO);
        atendida.atender(EN_EL_PASADO.plusMinutes(20));
        var noAsistio = new Consulta(medico, paciente, EN_EL_PASADO.plusHours(1));
        noAsistio.marcarNoAsistio(EN_EL_PASADO.plusHours(2));
        var cancelada = new Consulta(medico, paciente, EN_EL_FUTURO);
        cancelada.cancelar(MotivoCancelamiento.PACIENTE_DESISTIO);
        var deOtroMedico = new Consulta(otroMedico, paciente, EN_EL_FUTURO.plusHours(1));
        consultaRepository.saveAll(List.of(atendida, noAsistio, cancelada, deOtroMedico));

        medicoService.actualizar(medico.getId(), datos("Rosa Quispe", Especialidad.DERMATOLOGIA));

        assertThat(enLaBase(medico).getEspecialidad()).isEqualTo(Especialidad.DERMATOLOGIA);
    }

    private Medico enLaBase(Medico medico) {
        return medicoRepository.findById(medico.getId()).orElseThrow();
    }

    // Como los manda la página «Editar médico»: la ficha completa, con otro teléfono y otra dirección.
    private static DatosActualizarMedico datos(String nombre, Especialidad especialidad) {
        return new DatosActualizarMedico(nombre, "987650000", especialidad,
                new DatosDireccion("Jr. Huallaga", null, null, "Cercado de Lima", "Lima", "15001", "Lima"));
    }

    private Medico guardarMedico(String nombre, String correo, String documento) {
        return medicoRepository.save(new Medico(new DatosRegistroMedico(nombre, correo, "912345678", documento,
                Especialidad.CARDIOLOGIA, direccion(), "Clave-de-prueba-1")));
    }

    private Paciente guardarPaciente(String nombre, String correo, String documento) {
        return pacienteRepository.save(new Paciente(new DatosRegistroPaciente(nombre, correo, "987654321",
                documento, LocalDate.of(1990, 3, 12), direccion(), "Clave-de-prueba-1")));
    }

    private static DatosDireccion direccion() {
        return new DatosDireccion("Calle 1", null, null, "Centro", "Lima", "15001", "Lima");
    }
}
