package com.voll.api.domain.consulta;
import com.voll.api.domain.medico.Especialidad;

import java.time.LocalDateTime;

public record DatosDetalleConsulta(
        Long id,
        Long idMedico,
        String medicoNombre,
        Especialidad especialidad,
        Long idPaciente,
        LocalDateTime fecha,
        EstadoConsulta estado
) {
    public DatosDetalleConsulta(Consulta consulta) {
        this(
                consulta.getId(),
                consulta.getMedico().getId(),
                consulta.getMedico().getNombre(),
                consulta.getMedico().getEspecialidad(),
                consulta.getPaciente().getId(),
                consulta.getFecha(),
                consulta.getEstado()
        );
    }
}