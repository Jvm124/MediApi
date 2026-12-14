package com.voll.api.domain.cancelacion;

import com.voll.api.domain.ReglaDeLaBase;
import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.Consulta;
import com.voll.api.domain.consulta.ConsultaRepository;
import com.voll.api.domain.consulta.EstadoConsulta;
import com.voll.api.domain.consulta.MotivoCancelamiento;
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
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.mysql.MySQLContainer;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Prueba contra un MySQL real la tabla solicitudes_cancelacion de la migración V12 (docs/adr/0021). La app no crea
 * las tablas (ddl-auto=none), así que si un nombre de columna de SolicitudDeCancelacion no coincidiera con el de la
 * migración, solo una base real lo descubre. También prueba la regla de V12 (una sola solicitud pendiente por
 * consulta), y las consultas del repositorio, con su orden.
 * Testcontainers arranca MySQL en Docker, Flyway aplica las migraciones y al terminar se descarta, así que tu base
 * vollmed_api no se toca.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(SolicitudesDeCancelacion.class)
@EnabledIf("sePuedeEjecutar")
class SolicitudesDeCancelacionConMySQLTest {

    // En la clínica es el domingo 6 de enero de 2030 a las 9:00, y las consultas de prueba son desde el lunes 7.
    private static final LocalDateTime AHORA = LocalDateTime.of(2030, 1, 6, 9, 0);
    private static final LocalDateTime LUNES_A_LAS_10 = LocalDateTime.of(2030, 1, 7, 10, 0);
    private static final String MOTIVO = "Tengo una cirugía de emergencia";

    @TestConfiguration(proxyBeanMethods = false)
    static class Configuracion {

        @Bean
        @ServiceConnection
        MySQLContainer mysql() {
            // Es otro servidor, dentro de Docker: tu MySQL local no se toca.
            return new MySQLContainer("mysql:8.4");
        }

        // La hora de la clínica, parada, en lugar de ConfiguracionDelReloj.
        @Bean
        Clock reloj() {
            return Clock.fixed(AHORA.atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA);
        }
    }

    // Como en FechaDeNacimientoConMySQLTest: sin Docker se salta en tu equipo, y en el CI se ejecuta siempre.
    static boolean sePuedeEjecutar() {
        return System.getenv("CI") != null || DockerClientFactory.instance().isDockerAvailable();
    }

    @Autowired
    private SolicitudesDeCancelacion solicitudes;
    @Autowired
    private SolicitudDeCancelacionRepository solicitudRepository;
    @Autowired
    private ConsultaRepository consultaRepository;
    @Autowired
    private MedicoRepository medicoRepository;
    @Autowired
    private PacienteRepository pacienteRepository;
    @Autowired
    private UsuarioRepository usuarioRepository;
    @Autowired
    private EntityManager em;

    private Medico medico;
    private Paciente paciente;
    private Usuario cuentaDelMedico;
    private Usuario administrador;

    @BeforeEach
    void guardarPersonas() {
        medico = medicoRepository.save(new Medico(new DatosRegistroMedico("Ana Torres", "ana.torres@ejemplo.com",
                "912345678", "10000101", Especialidad.CARDIOLOGIA, direccion(), "Clave-de-prueba-1")));
        paciente = pacienteRepository.save(new Paciente(new DatosRegistroPaciente("Luis Prado",
                "luis.prado@ejemplo.com", "987654321", "20000101", LocalDate.of(1990, 3, 12), direccion(),
                "Clave-de-prueba-1")));
        cuentaDelMedico = new Usuario("ana.torres@ejemplo.com", "sin-uso", Rol.MEDICO);
        cuentaDelMedico.asignarMedico(medico);
        usuarioRepository.save(cuentaDelMedico);
        administrador = usuarioRepository.save(new Usuario("admin@ejemplo.com", "sin-uso", Rol.ADMINISTRADOR));
    }

    @Test
    @DisplayName("El pedido y la aprobación quedan en la base: quién pidió, por qué, quién aprobó y cuándo")
    void elRegistroQuedaEnLaBase() {
        var consulta = consulta(LUNES_A_LAS_10);
        solicitudes.pedir(consulta.getId(), MOTIVO, cuentaDelMedico);
        var id = solicitudRepository.findAll().getFirst().getId();
        guardarYOlvidar();
        // Mientras espera respuesta, la columna de la regla de V12 tiene el id de la consulta.
        assertThat(columna("estado", id)).isEqualTo("PENDIENTE");
        assertThat(columna("consulta_pendiente", id)).isEqualTo(consulta.getId());

        solicitudes.aprobar(id, administrador);
        guardarYOlvidar();

        var solicitud = solicitudRepository.findById(id).orElseThrow();
        assertThat(solicitud.getMotivo()).isEqualTo(MOTIVO);
        assertThat(solicitud.getPedidaPor().getId()).isEqualTo(cuentaDelMedico.getId());
        assertThat(solicitud.getPedidaEn()).isEqualTo(AHORA);
        assertThat(solicitud.getRespondidaPor().getId()).isEqualTo(administrador.getId());
        assertThat(solicitud.getRespondidaEn()).isEqualTo(AHORA);
        assertThat(solicitud.getRespuesta()).isNull();
        assertThat(columna("estado", id)).isEqualTo("APROBADA");
        // Ya respondida, no cuenta para la regla.
        assertThat(columna("consulta_pendiente", id)).isNull();
        var cancelada = consultaRepository.findById(consulta.getId()).orElseThrow();
        assertThat(cancelada.getEstado()).isEqualTo(EstadoConsulta.CANCELADA);
        assertThat(cancelada.getMotivo()).isEqualTo(MotivoCancelamiento.MEDICO_CANCELO);
    }

    @Test
    @DisplayName("Con una solicitud pendiente, pedir otra vez se avisa, y la consulta sigue programada")
    void yaPedidaSeAvisa() {
        var consulta = consulta(LUNES_A_LAS_10);
        solicitudes.pedir(consulta.getId(), MOTIVO, cuentaDelMedico);

        assertThatThrownBy(() -> solicitudes.pedir(consulta.getId(), MOTIVO, cuentaDelMedico))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Ya pediste la cancelación de esta consulta: espera la respuesta");
        assertThat(solicitudRepository.count()).isEqualTo(1);
        assertThat(consultaRepository.findById(consulta.getId()).orElseThrow().getEstado())
                .isEqualTo(EstadoConsulta.PROGRAMADA);
    }

    // Lo que pasa si dos pedidos llegan a la vez y los dos pasan la revisión de SolicitudesDeCancelacion: la base
    // rechaza el segundo, y el error trae el nombre de la regla, que es lo que se busca para avisar «Ya pediste».
    @Test
    @DisplayName("La base guarda una sola solicitud pendiente por consulta; las respondidas no cuentan")
    void unaPendientePorConsulta() {
        var consulta = consulta(LUNES_A_LAS_10);
        var rechazada = pedido(consulta, AHORA.minusHours(2));
        rechazada.rechazar(administrador, "No hay quién te reemplace", AHORA.minusHours(1));
        solicitudRepository.saveAndFlush(rechazada);
        // Rechazada la primera, se puede pedir otra vez.
        solicitudRepository.saveAndFlush(pedido(consulta, AHORA));

        assertThatThrownBy(() -> solicitudRepository.saveAndFlush(pedido(consulta, AHORA)))
                .isInstanceOfSatisfying(DataIntegrityViolationException.class, e -> assertThat(
                        ReglaDeLaBase.laRompe(e, "uk_solicitudes_cancelacion_una_pendiente")).isTrue());
    }

    @Test
    @DisplayName("Las pendientes van de la más antigua a la más nueva; las respondidas, de la última respuesta atrás")
    void lasListasYSuOrden() {
        var nueva = solicitudRepository.save(pedido(consulta(LUNES_A_LAS_10), AHORA.minusMinutes(10)));
        var antigua = solicitudRepository.save(pedido(consulta(LUNES_A_LAS_10.plusDays(1)), AHORA.minusMinutes(50)));
        var rechazada = pedido(consulta(LUNES_A_LAS_10.plusDays(2)), AHORA.minusHours(3));
        rechazada.rechazar(administrador, "No hay quién te reemplace", AHORA.minusMinutes(20));
        var aprobada = pedido(consulta(LUNES_A_LAS_10.plusDays(3)), AHORA.minusHours(3));
        aprobada.aprobar(administrador, AHORA.minusMinutes(40));
        solicitudRepository.saveAll(List.of(rechazada, aprobada));
        guardarYOlvidar();

        assertThat(solicitudes.pendientes()).extracting(DatosSolicitudDeCancelacion::id)
                .containsExactly(antigua.getId(), nueva.getId());
        var primeraPagina = solicitudes.respondidas(PageRequest.of(0, 1));
        assertThat(primeraPagina.getContent()).extracting(DatosSolicitudDeCancelacion::id)
                .containsExactly(rechazada.getId());
        assertThat(primeraPagina.getTotalElements()).isEqualTo(2);
        assertThat(solicitudes.respondidas(PageRequest.of(1, 1)).getContent())
                .extracting(DatosSolicitudDeCancelacion::id)
                .containsExactly(aprobada.getId());
        // Lo que ve el administrador: con quién es la consulta y cómo avisarle al paciente.
        var vista = solicitudes.pendientes().getFirst();
        assertThat(vista.medicoNombre()).isEqualTo("Ana Torres");
        assertThat(vista.pacienteNombre()).isEqualTo("Luis Prado");
        assertThat(vista.pacienteTelefono()).isEqualTo("987654321");
        assertThat(vista.respondidaPor()).isNull();
    }

    @Test
    @DisplayName("La agenda encuentra los pedidos de sus consultas, y no los de otras")
    void losPedidosDeLasConsultasDeLaAgenda() {
        var lunes = consulta(LUNES_A_LAS_10);
        var martes = consulta(LUNES_A_LAS_10.plusDays(1));
        var rechazado = pedido(lunes, AHORA.minusHours(1));
        rechazado.rechazar(administrador, "No hay quién te reemplace", AHORA.minusMinutes(50));
        solicitudRepository.save(rechazado);
        var otraVez = solicitudRepository.save(pedido(lunes, AHORA.minusMinutes(10)));
        var delMartes = solicitudRepository.save(pedido(martes, AHORA.minusMinutes(30)));
        solicitudRepository.save(pedido(consulta(LUNES_A_LAS_10.plusDays(2)), AHORA));
        guardarYOlvidar();

        var deLaAgenda = List.of(lunes.getId(), martes.getId());
        assertThat(solicitudRepository.findByConsultaIdInOrderByPedidaEnAscIdAsc(deLaAgenda))
                .extracting(SolicitudDeCancelacion::getId)
                .containsExactly(rechazado.getId(), delMartes.getId(), otraVez.getId());
    }

    private Consulta consulta(LocalDateTime fecha) {
        return consultaRepository.save(new Consulta(medico, paciente, fecha));
    }

    private SolicitudDeCancelacion pedido(Consulta consulta, LocalDateTime pedidaEn) {
        return new SolicitudDeCancelacion(consulta, MOTIVO, cuentaDelMedico, pedidaEn);
    }

    // Lo que dice la columna, leído con SQL, sin pasar por la entidad.
    private Object columna(String nombre, Long id) {
        return em.createNativeQuery("SELECT " + nombre + " FROM solicitudes_cancelacion WHERE id = ?1")
                .setParameter(1, id)
                .getSingleResult();
    }

    // Manda a la base lo pendiente y olvida las entidades, para que lo siguiente se lea de MySQL y no de la memoria.
    private void guardarYOlvidar() {
        em.flush();
        em.clear();
    }

    private static DatosDireccion direccion() {
        return new DatosDireccion("Calle 1", null, null, "Centro", "Lima", "15001", "Lima");
    }
}
