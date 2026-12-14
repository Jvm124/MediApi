package com.voll.api.domain.paciente;

import com.voll.api.domain.direccion.DatosDireccion;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.time.LocalDate;

public record DatosRegistroPacientePorStaff(
        @NotBlank String nombre,
        @NotBlank @Pattern(regexp = "9\\d{8}") String telefono,
        @NotBlank @Pattern(regexp = "\\d{8}") String documento,
        // Obligatoria, como en el registro web (docs/adr/0019).
        @FechaDeNacimiento LocalDate fechaNacimiento,
        @NotBlank @Email String email,
        @NotNull @Valid DatosDireccion direccion
) {
}
