package com.voll.api.domain.consulta;

import com.voll.api.domain.direccion.DatosDireccion;
import com.voll.api.domain.medico.DatosRegistroMedico;
import com.voll.api.domain.medico.Especialidad;
import com.voll.api.domain.medico.Medico;
import com.voll.api.domain.medico.MedicoRepository;
import com.voll.api.domain.paciente.DatosRegistroPaciente;
import com.voll.api.domain.paciente.Paciente;
import com.voll.api.domain.paciente.PacienteRepository;
import com.voll.api.domain.paciente.PacienteService;
import com.voll.api.domain.usuario.EstadoUsuario;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.domain.usuario.UsuarioRepository;
import com.voll.api.domain.usuario.UsuarioService;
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

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Suspende a un médico y da de baja a un paciente en la aplicación completa, con MySQL en Docker (Testcontainers),
 * y mira en la base qué consultas se cancelaron (docs/adr/0011). Comprueba lo que CancelacionPorBajaTest no puede:
 * que la base devuelva solo las programadas que todavía no llegan, y solo las de esa ficha.
 */
@SpringBootTest(properties = {
        "api.security.token.secret=secreto-solo-para-pruebas-de-32-bytes-o-mas",
        // Sin admin inicial, como en AplicacionCompletaConMySQLTest.
        "api.admin.correo=",
        "api.admin.contrasenia="
})
@EnabledIf("sePuedeEjecutar")
class ConsultasAlDarDeBajaConMySQLTest {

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
    private UsuarioService usuarioService;
    @Autowired
    private PacienteService pacienteService;
    @Autowired
    private MedicoRepository medicoRepository;
    @Autowired
    private PacienteRepository pacienteRepository;
    @Autowired
    private ConsultaRepository consultaRepository;
    @Autowired
    private UsuarioRepository usuarioRepository;

    @Test
    @DisplayName("Al suspender a un médico se cancelan sus consultas futuras; las pasadas y las de otro médico, no")
    void suspenderAUnMedico() {
        var medico = guardarMedico("Ana Torres", "ana.torres@ejemplo.com", "10000101");
        var otroMedico = guardarMedico("Carlos Díaz", "carlos.diaz@ejemplo.com", "10000102");
        var paciente = guardarPaciente("Luis Prado", "luis.prado@ejemplo.com", "20000101");
        var cuenta = new Usuario("ana.torres@ejemplo.com", "sin-uso", Rol.MEDICO);
        cuenta.asignarMedico(medico);
        usuarioRepository.save(cuenta);
        var futura = consultaRepository.save(new Consulta(medico, paciente, EN_EL_FUTURO));
        var pasada = consultaRepository.save(new Consulta(medico, paciente, EN_EL_PASADO));
        var deOtroMedico = consultaRepository.save(new Consulta(otroMedico, paciente, EN_EL_FUTURO.plusHours(1)));

        usuarioService.suspender(cuenta.getId(), administrador());

        var cancelada = consultaRepository.findById(futura.getId()).orElseThrow();
        assertThat(cancelada.getEstado()).isEqualTo(EstadoConsulta.CANCELADA);
        assertThat(cancelada.getMotivo()).isEqualTo(MotivoCancelamiento.MEDICO_CANCELO);
        assertThat(estadoDe(pasada)).isEqualTo(EstadoConsulta.PROGRAMADA);
        assertThat(estadoDe(deOtroMedico)).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    @Test
    @DisplayName("Al dar de baja a un paciente se cancelan sus consultas futuras con «el paciente desistió»")
    void darDeBajaAUnPaciente() {
        var medico = guardarMedico("Rosa Quispe", "rosa.quispe@ejemplo.com", "10000103");
        var paciente = guardarPaciente("Marta Ríos", "marta.rios@ejemplo.com", "20000102");
        var otroPaciente = guardarPaciente("Jorge Vela", "jorge.vela@ejemplo.com", "20000103");
        var futura = consultaRepository.save(new Consulta(medico, paciente, EN_EL_FUTURO));
        var deOtroPaciente = consultaRepository.save(new Consulta(medico, otroPaciente, EN_EL_FUTURO.plusHours(1)));

        pacienteService.eliminar(paciente.getId(), administrador());

        var cancelada = consultaRepository.findById(futura.getId()).orElseThrow();
        assertThat(cancelada.getEstado()).isEqualTo(EstadoConsulta.CANCELADA);
        assertThat(cancelada.getMotivo()).isEqualTo(MotivoCancelamiento.PACIENTE_DESISTIO);
        assertThat(estadoDe(deOtroPaciente)).isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    private Medico guardarMedico(String nombre, String correo, String documento) {
        return medicoRepository.save(new Medico(new DatosRegistroMedico(nombre, correo, "912345678", documento,
                Especialidad.CARDIOLOGIA, direccion(), "Clave-de-prueba-1")));
    }

    private Paciente guardarPaciente(String nombre, String correo, String documento) {
        return pacienteRepository.save(new Paciente(new DatosRegistroPaciente(nombre, correo, "987654321",
                documento, LocalDate.of(1990, 3, 12), direccion(), "Clave-de-prueba-1")));
    }

    private EstadoConsulta estadoDe(Consulta consulta) {
        return consultaRepository.findById(consulta.getId()).orElseThrow().getEstado();
    }

    // Solo se usa su id, para comprobar que no se está suspendiendo a sí mismo.
    private static Usuario administrador() {
        return new Usuario(-1L, "admin@ejemplo.com", "sin-uso", Rol.ADMINISTRADOR, null, null, EstadoUsuario.ACTIVO);
    }

    private static DatosDireccion direccion() {
        return new DatosDireccion("Calle 1", null, null, "Centro", "Lima", "15001", "Lima");
    }
}
