package com.voll.api.domain.cancelacion;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.Consulta;
import com.voll.api.domain.consulta.MotivoCancelamiento;
import com.voll.api.domain.usuario.Usuario;
import jakarta.persistence.*;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * El pedido de un médico para cancelar una de sus consultas, con su motivo (docs/adr/0021). Lo responde un
 * administrador: si lo aprueba, la consulta se cancela con «El médico canceló»; si lo rechaza, escribe por qué, y el
 * médico lo ve en su agenda. La solicitud no se borra: queda quién la pidió, por qué, quién respondió y cuándo.
 */
@Table(name = "solicitudes_cancelacion")
@Entity(name = "SolicitudDeCancelacion")
@Getter
@NoArgsConstructor
@EqualsAndHashCode(of = "id")
public class SolicitudDeCancelacion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "consulta_id")
    private Consulta consulta;

    // Por qué el médico necesita cancelar, con sus palabras.
    private String motivo;

    @Enumerated(EnumType.STRING)
    private EstadoSolicitudDeCancelacion estado;

    // La cuenta del médico que la pidió, y cuándo, con la hora de Lima.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pedida_por")
    private Usuario pedidaPor;

    private LocalDateTime pedidaEn;

    // La cuenta del administrador que respondió, cuándo y, si la rechazó, por qué. Mientras está pendiente, null.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "respondida_por")
    private Usuario respondidaPor;

    private LocalDateTime respondidaEn;

    private String respuesta;

    public SolicitudDeCancelacion(Consulta consulta, String motivo, Usuario medico, LocalDateTime ahora) {
        this.consulta = consulta;
        this.motivo = motivo.strip();
        this.estado = EstadoSolicitudDeCancelacion.PENDIENTE;
        this.pedidaPor = medico;
        this.pedidaEn = ahora;
    }

    // PENDIENTE -> APROBADA, y la consulta se cancela con «El médico canceló». Sin la regla de las 24 horas, que es
    // para el paciente: la ausencia de un médico no siempre se sabe con un día de anticipación, y la dirección decide
    // cada caso. Pero no desde la hora de la consulta. Si la consulta ya no está programada (la canceló el paciente,
    // por ejemplo), Consulta.cancelar lo rechaza y nada cambia. «ahora» es la hora de la clínica.
    public void aprobar(Usuario administrador, LocalDateTime ahora) {
        verificarQueEstaPendiente();
        if (!ahora.isBefore(consulta.getFecha())) {
            throw new ValidacionException("Ya pasó la hora de la consulta: ya no se puede cancelar");
        }
        consulta.cancelar(MotivoCancelamiento.MEDICO_CANCELO);
        responder(EstadoSolicitudDeCancelacion.APROBADA, administrador, ahora, null);
    }

    // PENDIENTE -> RECHAZADA, con la respuesta que verá el médico. La consulta sigue como estaba.
    public void rechazar(Usuario administrador, String respuesta, LocalDateTime ahora) {
        verificarQueEstaPendiente();
        responder(EstadoSolicitudDeCancelacion.RECHAZADA, administrador, ahora, respuesta.strip());
    }

    private void verificarQueEstaPendiente() {
        if (this.estado != EstadoSolicitudDeCancelacion.PENDIENTE) {
            throw new ValidacionException("Esta solicitud ya fue respondida");
        }
    }

    private void responder(EstadoSolicitudDeCancelacion respuestaFinal, Usuario administrador, LocalDateTime ahora,
                           String texto) {
        this.estado = respuestaFinal;
        this.respondidaPor = administrador;
        this.respondidaEn = ahora;
        this.respuesta = texto;
    }
}
