package com.voll.api.domain.consulta;

import java.time.LocalDateTime;

public record DatosDetalleConsultaMedico(
        Long id,
        Long idPaciente,
        String pacienteNombre,
        Long idMedico,
        LocalDateTime fecha,
        EstadoConsulta estado
) {
    public DatosDetalleConsultaMedico(Consulta consulta) {
        this(
                consulta.getId(),
                consulta.getPaciente().getId(),
                consulta.getPaciente().getNombre(),
                consulta.getMedico().getId(),
                consulta.getFecha(),
                consulta.getEstado()
        );
    }
}
