package com.voll.api.domain.paciente;

import com.voll.api.domain.direccion.DatosDireccion;
import com.voll.api.domain.usuario.ContraseniaSegura;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.time.LocalDate;

public record DatosRegistroPaciente(
        @NotBlank String nombre,
        @NotBlank @Email String email,
        @NotBlank @Pattern(regexp = "9\\d{8}") String telefono,
        @NotBlank @Pattern(regexp = "\\d{8}") String documento,
        // Obligatoria, desde 1900 hasta hoy (docs/adr/0019).
        @FechaDeNacimiento LocalDate fechaNacimiento,
        @NotNull @Valid DatosDireccion direccion,
        @ContraseniaSegura String contrasenia
) {
}
