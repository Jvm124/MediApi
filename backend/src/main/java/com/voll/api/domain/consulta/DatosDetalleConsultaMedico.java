package com.voll.api.domain.consulta;

import java.time.LocalDate;
import java.time.LocalDateTime;

// Una consulta de la agenda del médico.
public record DatosDetalleConsultaMedico(
        Long id,
        Long idPaciente,
        String pacienteNombre,
        // Los años cumplidos del paciente hoy, o null si no se sabe su fecha de nacimiento (docs/adr/0019). Va la
        // edad y no la fecha: es lo que el médico necesita ver.
        Integer pacienteEdad,
        Long idMedico,
        LocalDateTime fecha,
        EstadoConsulta estado
) {
    public DatosDetalleConsultaMedico(Consulta consulta, LocalDate hoy) {
        this(
                consulta.getId(),
                consulta.getPaciente().getId(),
                consulta.getPaciente().getNombre(),
                consulta.getPaciente().edadEn(hoy),
                consulta.getMedico().getId(),
                consulta.getFecha(),
                consulta.getEstado()
        );
    }
}
