package com.voll.api;

import com.voll.api.domain.consulta.Consulta;
import com.voll.api.domain.consulta.ConsultaRepository;
import com.voll.api.domain.direccion.DatosDireccion;
import com.voll.api.domain.medico.DatosRegistroMedico;
import com.voll.api.domain.medico.Especialidad;
import com.voll.api.domain.medico.Medico;
import com.voll.api.domain.medico.MedicoRepository;
import com.voll.api.domain.paciente.DatosRegistroPaciente;
import com.voll.api.domain.paciente.Paciente;
import com.voll.api.domain.paciente.PacienteRepository;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.domain.usuario.UsuarioRepository;
import com.voll.api.infra.security.TokenService;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.mysql.MySQLContainer;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Pide las tres listas de consultas a la aplicación completa, con MySQL en Docker (Testcontainers) y tokens de
 * verdad: la del paciente, la agenda del médico y la de recepción. Con open-in-view apagado (CAL-03), la sesión
 * con la base se cierra al salir del repositorio, así que lo que cada respuesta muestra del médico o del paciente
 * tiene que llegar cargado en la misma consulta, con JOIN FETCH. Si alguien lo quita, estas pruebas fallan con
 * un 500 (LazyInitializationException).
 *
 * <p>No es @Transactional a propósito: la transacción de la prueba dejaría la sesión abierta durante toda la
 * petición, como open-in-view, y escondería el error.
 */
@SpringBootTest(properties = {
        "api.security.token.secret=secreto-solo-para-pruebas-de-32-bytes-o-mas",
        // Sin admin inicial, como en AplicacionCompletaConMySQLTest.
        "api.admin.correo=",
        "api.admin.contrasenia="
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS) // una sola instancia para las 3 pruebas: los datos se guardan una vez
@EnabledIf("sePuedeEjecutar")
class ListasDeConsultasConMySQLTest {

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

    private static final LocalDateTime LUNES_A_LAS_10 = LocalDateTime.of(2030, 1, 7, 10, 0);

    @Autowired
    private MockMvc mvc;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private MedicoRepository medicoRepository;

    @Autowired
    private PacienteRepository pacienteRepository;

    @Autowired
    private ConsultaRepository consultaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    private Long idPaciente;
    private String tokenDelPaciente;
    private String tokenDelMedico;
    private String tokenDeRecepcion;

    // Cada save se guarda en la base en su propia transacción, como en la aplicación.
    @BeforeAll
    void guardarUnaConsultaConSusCuentas() {
        var medico = medicoRepository.save(new Medico(new DatosRegistroMedico("Ana Torres", "ana@ejemplo.com",
                "912345678", "10000001", Especialidad.CARDIOLOGIA, direccion(), "Clave-de-prueba-1")));
        var paciente = pacienteRepository.save(new Paciente(new DatosRegistroPaciente("Luis Prado",
                "luis@ejemplo.com", "987654321", "20000001", LocalDate.of(1990, 3, 12), direccion(),
                "Clave-de-prueba-1")));
        consultaRepository.save(new Consulta(medico, paciente, LUNES_A_LAS_10));
        idPaciente = paciente.getId();

        var cuentaDelPaciente = new Usuario("luis@ejemplo.com", "sin-uso", Rol.PACIENTE);
        cuentaDelPaciente.asignarPaciente(paciente);
        var cuentaDelMedico = new Usuario("ana@ejemplo.com", "sin-uso", Rol.MEDICO);
        cuentaDelMedico.asignarMedico(medico);

        tokenDelPaciente = tokenDe(cuentaDelPaciente);
        tokenDelMedico = tokenDe(cuentaDelMedico);
        tokenDeRecepcion = tokenDe(new Usuario("recepcion@ejemplo.com", "sin-uso", Rol.RECEPCIONISTA));
    }

    @Test
    @DisplayName("El paciente ve sus consultas con el nombre y la especialidad del médico")
    void listaDelPaciente() throws Exception {
        mvc.perform(get("/consultas/me").header("Authorization", tokenDelPaciente))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].medicoNombre").value("Ana Torres"))
                .andExpect(jsonPath("$[0].especialidad").value("CARDIOLOGIA"));
    }

    @Test
    @DisplayName("El médico ve su agenda con el nombre del paciente")
    void agendaDelMedico() throws Exception {
        mvc.perform(get("/consultas/medico").header("Authorization", tokenDelMedico))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].pacienteNombre").value("Luis Prado"));
    }

    @Test
    @DisplayName("Recepción ve las consultas de un paciente con el nombre del médico")
    void listaDeRecepcion() throws Exception {
        mvc.perform(get("/consultas/paciente/" + idPaciente).header("Authorization", tokenDeRecepcion))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].medicoNombre").value("Ana Torres"));
    }

    // Guarda la cuenta y devuelve su token, como el que recibe el frontend al iniciar sesión.
    private String tokenDe(Usuario cuenta) {
        return "Bearer " + tokenService.generateToken(usuarioRepository.save(cuenta));
    }

    private static DatosDireccion direccion() {
        return new DatosDireccion("Calle 1", null, null, "Centro", "Lima", "15001", "Lima");
    }
}
