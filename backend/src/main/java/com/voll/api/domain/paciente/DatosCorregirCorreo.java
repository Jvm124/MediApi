package com.voll.api.domain.paciente;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// El correo corregido de un paciente sin cuenta web (PUT /pacientes/{id}/correo, docs/adr/0012). Como en el alta por
// mostrador, es obligatorio, y cabe en la columna email de la tabla pacientes (V2: VARCHAR(100)).
public record DatosCorregirCorreo(
        @NotBlank @Email @Size(max = 100) String email
) {
}
