package com.voll.api.domain.paciente;

import java.time.LocalDate;

// La fecha de nacimiento que completa en «Mi perfil» un paciente registrado antes de que se pidiera (docs/adr/0019).
// Llega como "AAAA-MM-DD", por ejemplo "1990-03-12".
public record DatosFechaDeNacimiento(
        @FechaDeNacimiento LocalDate fechaNacimiento
) {
}
