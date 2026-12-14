package com.voll.api.domain.cancelacion;

import com.voll.api.domain.consulta.EstadoConsulta;
import com.voll.api.domain.medico.Especialidad;

import java.time.LocalDateTime;

// Una solicitud de cancelación, como la ve el administrador (docs/adr/0021): la consulta, el médico, el motivo, y el
// paciente con su teléfono, para avisarle si se aprueba, porque MediApi no envía correos. Si ya se respondió, quién
// respondió (su correo), cuándo y, si se rechazó, por qué.
public record DatosSolicitudDeCancelacion(
        Long id,
        Long idConsulta,
        LocalDateTime fechaConsulta,
        EstadoConsulta estadoConsulta,
        String medicoNombre,
        Especialidad especialidad,
        String pacienteNombre,
        String pacienteTelefono,
        String motivo,
        EstadoSolicitudDeCancelacion estado,
        LocalDateTime pedidaEn,
        String respondidaPor,
        LocalDateTime respondidaEn,
        String respuesta
) {
    public DatosSolicitudDeCancelacion(SolicitudDeCancelacion solicitud) {
        this(
                solicitud.getId(),
                solicitud.getConsulta().getId(),
                solicitud.getConsulta().getFecha(),
                solicitud.getConsulta().getEstado(),
                solicitud.getConsulta().getMedico().getNombre(),
                solicitud.getConsulta().getMedico().getEspecialidad(),
                solicitud.getConsulta().getPaciente().getNombre(),
                solicitud.getConsulta().getPaciente().getTelefono(),
                solicitud.getMotivo(),
                solicitud.getEstado(),
                solicitud.getPedidaEn(),
                solicitud.getRespondidaPor() == null ? null : solicitud.getRespondidaPor().getCorreo(),
                solicitud.getRespondidaEn(),
                solicitud.getRespuesta()
        );
    }
}
