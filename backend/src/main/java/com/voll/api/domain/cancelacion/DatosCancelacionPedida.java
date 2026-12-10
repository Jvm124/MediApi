package com.voll.api.domain.cancelacion;

// Lo que ve el médico en su agenda del último pedido de cancelación de una consulta (docs/adr/0021): si espera
// respuesta o si se rechazó, y por qué. Una aprobada no sale: la consulta ya está cancelada.
public record DatosCancelacionPedida(
        EstadoSolicitudDeCancelacion estado,
        String motivo,
        String respuesta
) {
    public DatosCancelacionPedida(SolicitudDeCancelacion solicitud) {
        this(solicitud.getEstado(), solicitud.getMotivo(), solicitud.getRespuesta());
    }
}
