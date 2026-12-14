package com.voll.api.domain.medico;

import com.voll.api.domain.direccion.DatosDireccion;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

// Lo que el administrador corrige de un médico (docs/adr/0022): la ficha, menos el DNI y el correo, que van con su
// identidad y con su cuenta. El formulario manda siempre todo, así que todo es obligatorio, con las reglas del alta
// (DatosRegistroMedico). Antes cada dato era opcional, y un nombre vacío se guardaba.
public record DatosActualizarMedico(
        @NotBlank String nombre,
        @NotBlank @Pattern(regexp = "9\\d{8}") String telefono,
        @NotNull Especialidad especialidad,
        @NotNull @Valid DatosDireccion direccion
) {
}
