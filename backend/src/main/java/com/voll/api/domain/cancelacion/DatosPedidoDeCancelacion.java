package com.voll.api.domain.cancelacion;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// El cuerpo de POST /consultas/{id}/pedir-cancelacion: por qué el médico necesita cancelar (docs/adr/0021). Lo lee el
// administrador que decide, y queda guardado.
public record DatosPedidoDeCancelacion(
        @NotBlank(message = "Escribe por qué necesitas cancelar la consulta")
        @Size(min = 10, max = 500, message = "Escribe entre 10 y 500 caracteres")
        String motivo
) {
}
