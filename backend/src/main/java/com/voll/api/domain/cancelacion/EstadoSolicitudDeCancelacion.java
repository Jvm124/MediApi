package com.voll.api.domain.cancelacion;

// Una solicitud empieza PENDIENTE, y un administrador la deja APROBADA (la consulta se cancela) o RECHAZADA (la
// consulta sigue programada). Después ya no cambia (docs/adr/0021).
public enum EstadoSolicitudDeCancelacion {
    PENDIENTE,
    APROBADA,
    RECHAZADA
}
