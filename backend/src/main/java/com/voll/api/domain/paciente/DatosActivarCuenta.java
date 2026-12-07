package com.voll.api.domain.paciente;

import com.voll.api.domain.usuario.ContraseniaSegura;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Lo que envía el paciente de mostrador para activar su cuenta web (BUG-11): su DNI, el código que le dio recepción y
 * la contraseña que quiere usar. El código vale igual en minúsculas, con espacios o sin guion.
 */
public record DatosActivarCuenta(
        @NotBlank @Pattern(regexp = "\\d{8}") String documento,
        @NotBlank @Size(max = 20) String codigo,
        @ContraseniaSegura String contrasenia
) {
}
