package com.voll.api.domain.consulta;

public enum EstadoConsulta {
    PROGRAMADA,
    CANCELADA,
    ATENDIDA,
    // El paciente no vino. Lo marca el médico, desde 30 minutos después de la hora de la consulta (docs/adr/0020).
    NO_ASISTIO
}
