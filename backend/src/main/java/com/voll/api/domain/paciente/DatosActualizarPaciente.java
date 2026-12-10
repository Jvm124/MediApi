package com.voll.api.domain.paciente;

import com.voll.api.domain.direccion.DatosDireccion;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;

// Lo que el paciente corrige en «Mi perfil» (PUT /pacientes/me): su teléfono y su dirección, como el médico. El nombre
// no, porque va con el DNI (docs/adr/0017). Lo que llega en null se queda como estaba.
public record DatosActualizarPaciente(
        @Pattern(regexp = "9\\d{8}") String telefono,
        @Valid DatosDireccion direccion
) {
}