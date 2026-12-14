package com.voll.api.domain.cancelacion;

import com.voll.api.domain.ReglaDeLaBase;
import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.ConsultaRepository;
import com.voll.api.domain.consulta.EstadoConsulta;
import com.voll.api.domain.usuario.Usuario;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

/**
 * El médico ya no cancela sus consultas directo: pide la cancelación con su motivo, y un administrador la aprueba o
 * la rechaza (docs/adr/0021). Así queda el registro de por qué se canceló cada consulta y de quién lo autorizó.
 */
@Service
@RequiredArgsConstructor
public class SolicitudesDeCancelacion {

    // La regla de V12: una consulta tiene a lo más una solicitud pendiente.
    private static final String REGLA_UNA_PENDIENTE = "uk_solicitudes_cancelacion_una_pendiente";
    private static final String YA_PEDIDA = "Ya pediste la cancelación de esta consulta: espera la respuesta";

    private final ConsultaRepository consultaRepository;
    private final SolicitudDeCancelacionRepository solicitudRepository;
    // La hora de la clínica (ConfiguracionDelReloj); en las pruebas, una hora fija.
    private final Clock reloj;

    // El médico pide cancelar una de sus consultas programadas, antes de su hora y con su motivo.
    @Transactional
    public DatosCancelacionPedida pedir(Long idConsulta, String motivo, Usuario usuarioLogueado) {
        var consulta = consultaRepository.findById(idConsulta)
                .orElseThrow(() -> new ValidacionException("No existe una consulta con el id informado"));
        var medico = usuarioLogueado.getMedico();
        if (medico == null || !consulta.getMedico().getId().equals(medico.getId())) {
            throw new ValidacionException("Solo puedes pedir la cancelación de tus consultas");
        }
        if (consulta.getEstado() != EstadoConsulta.PROGRAMADA) {
            throw new ValidacionException("Solo se puede cancelar una consulta programada");
        }
        var ahora = LocalDateTime.now(reloj);
        if (!ahora.isBefore(consulta.getFecha())) {
            throw new ValidacionException("Ya pasó la hora de la consulta: márcala como atendida o «No asistió»");
        }
        if (solicitudRepository.existsByConsultaIdAndEstado(idConsulta, EstadoSolicitudDeCancelacion.PENDIENTE)) {
            throw new ValidacionException(YA_PEDIDA);
        }

        var solicitud = new SolicitudDeCancelacion(consulta, motivo, usuarioLogueado, ahora);
        // Otro pedido de la misma consulta, que llegó al mismo tiempo, pudo pasar la misma revisión. Si se guardó
        // primero, la base rechaza este por la regla de V12. saveAndFlush lo manda a la base aquí, dentro del try.
        try {
            solicitudRepository.saveAndFlush(solicitud);
        } catch (DataIntegrityViolationException e) {
            if (ReglaDeLaBase.laRompe(e, REGLA_UNA_PENDIENTE)) {
                throw new ValidacionException(YA_PEDIDA);
            }
            throw e; // cualquier otro problema con los datos sigue a TratadorDeErrores
        }
        return new DatosCancelacionPedida(solicitud);
    }

    // Las que esperan respuesta, de la más antigua a la más nueva.
    @Transactional(readOnly = true)
    public List<DatosSolicitudDeCancelacion> pendientes() {
        return solicitudRepository.buscarConEstado(EstadoSolicitudDeCancelacion.PENDIENTE).stream()
                .map(DatosSolicitudDeCancelacion::new)
                .toList();
    }

    // Las ya respondidas, de la última respuesta a la primera: el registro para verificar quién autorizó qué.
    @Transactional(readOnly = true)
    public Page<DatosSolicitudDeCancelacion> respondidas(Pageable paginacion) {
        return solicitudRepository.buscarRespondidas(EstadoSolicitudDeCancelacion.PENDIENTE, paginacion)
                .map(DatosSolicitudDeCancelacion::new);
    }

    // La consulta se cancela con «El médico canceló», y queda quién lo aprobó y cuándo.
    @Transactional
    public DatosSolicitudDeCancelacion aprobar(Long idSolicitud, Usuario administrador) {
        var solicitud = buscar(idSolicitud);
        solicitud.aprobar(administrador, LocalDateTime.now(reloj));
        return new DatosSolicitudDeCancelacion(solicitud);
    }

    // La consulta sigue programada, y el médico ve en su agenda por qué no se aprobó.
    @Transactional
    public DatosSolicitudDeCancelacion rechazar(Long idSolicitud, String respuesta, Usuario administrador) {
        var solicitud = buscar(idSolicitud);
        solicitud.rechazar(administrador, respuesta, LocalDateTime.now(reloj));
        return new DatosSolicitudDeCancelacion(solicitud);
    }

    private SolicitudDeCancelacion buscar(Long idSolicitud) {
        return solicitudRepository.findById(idSolicitud)
                .orElseThrow(() -> new ValidacionException("No existe una solicitud de cancelación con ese id"));
    }
}
