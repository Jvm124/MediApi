package com.voll.api.domain.consulta;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.medico.Medico;
import com.voll.api.domain.paciente.Paciente;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Duration;
import java.time.LocalDateTime;

@Table(name = "consultas")
@Entity(name = "Consulta")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class Consulta {

    // Cuánto espera el médico a un paciente antes de poder marcar que no vino: el rango promedio de una consulta
    // (docs/adr/0020). La consulta sigue ocupando su hora entera (docs/adr/0015).
    public static final Duration ESPERA_PARA_NO_ASISTIO = Duration.ofMinutes(30);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medico_id")
    private Medico medico;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paciente_id")
    private Paciente paciente;

    private LocalDateTime fecha;

    @Enumerated(EnumType.STRING)
    private MotivoCancelamiento motivo;

    @Enumerated(EnumType.STRING)
    private EstadoConsulta estado;

    public Consulta(Medico medico, Paciente paciente, LocalDateTime fecha) {
        this.medico = medico;
        this.paciente = paciente;
        this.fecha = fecha;
        this.estado = EstadoConsulta.PROGRAMADA;
        this.motivo = null;
    }

    // PROGRAMADA -> ATENDIDA. Cierra la consulta: el médico la dio por terminada. Solo desde la hora de la consulta:
    // antes, el paciente todavía no pudo ser atendido. «ahora» es la hora de la clínica.
    public void atender(LocalDateTime ahora) {
        if (this.estado != EstadoConsulta.PROGRAMADA) {
            throw new ValidacionException("Solo se puede atender una consulta programada");
        }
        if (ahora.isBefore(this.fecha)) {
            throw new ValidacionException("Solo se puede marcar como atendida desde la hora de la consulta");
        }
        this.estado = EstadoConsulta.ATENDIDA;
    }

    // PROGRAMADA -> NO_ASISTIO. El paciente no vino: el médico lo marca desde 30 minutos después de la hora de la
    // consulta; antes, el paciente todavía puede llegar. Sin esta marca, la consulta se quedaba PROGRAMADA para
    // siempre, porque ya no se puede cancelar (docs/adr/0020).
    public void marcarNoAsistio(LocalDateTime ahora) {
        if (this.estado != EstadoConsulta.PROGRAMADA) {
            throw new ValidacionException("Solo se puede marcar «No asistió» en una consulta programada");
        }
        if (ahora.isBefore(this.fecha.plus(ESPERA_PARA_NO_ASISTIO))) {
            throw new ValidacionException(
                    "«No asistió» se puede marcar desde 30 minutos después de la hora de la consulta");
        }
        this.estado = EstadoConsulta.NO_ASISTIO;
    }

    // PROGRAMADA -> CANCELADA. Ya no se puede cancelar una atendida ni una ya cancelada.
    public void cancelar(MotivoCancelamiento motivo) {
        if (this.estado != EstadoConsulta.PROGRAMADA) {
            throw new ValidacionException("Solo se puede cancelar una consulta programada");
        }
        this.estado = EstadoConsulta.CANCELADA;
        this.motivo = motivo;
    }
}
