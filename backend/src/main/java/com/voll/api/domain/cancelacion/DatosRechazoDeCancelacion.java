package com.voll.api.domain.cancelacion;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// El cuerpo de POST /solicitudes-cancelacion/{id}/rechazar: por qué no se aprueba (docs/adr/0021). Lo ve el médico en
// su agenda, y queda guardado.
public record DatosRechazoDeCancelacion(
        @NotBlank(message = "Escribe por qué no se aprueba")
        @Size(max = 500, message = "Escribe hasta 500 caracteres")
        String respuesta
) {
}
