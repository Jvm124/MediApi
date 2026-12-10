package com.voll.api.domain.paciente;

import com.voll.api.domain.direccion.Direccion;

import java.time.LocalDate;

public record DatosDetallePaciente(
        Long id,
        String nombre,
        String email,
        String telefono,
        String documento,
        // Sale como "AAAA-MM-DD", o null si el paciente se registró antes de que se pidiera (docs/adr/0019).
        LocalDate fechaNacimiento,
        Direccion direccion
) {
    public DatosDetallePaciente(Paciente paciente){
        this(
                paciente.getId(),
                paciente.getNombre(),
                paciente.getEmail(),
                paciente.getTelefono(),
                paciente.getDocumento(),
                paciente.getFechaNacimiento(),
                paciente.getDireccion()
        );
    }
}
