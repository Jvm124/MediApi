package com.voll.api.domain.paciente;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.time.LocalDate;

/**
 * Comprueba la regla de {@link FechaDeNacimiento}. El reloj lo da Bean Validation (getClockProvider), que
 * ConfiguracionDelReloj conecta con el de la aplicación: así «hoy» es el día en Lima, y en las pruebas, el día fijado.
 */
public class ValidadorDeFechaDeNacimiento implements ConstraintValidator<FechaDeNacimiento, LocalDate> {

    // La fecha más antigua que se acepta. Antes de 1900, lo más probable es que el año esté mal escrito.
    static final LocalDate PRIMER_DIA = LocalDate.of(1900, 1, 1);

    @Override
    public boolean isValid(LocalDate fecha, ConstraintValidatorContext context) {
        if (fecha == null) {
            return false;
        }
        var hoy = LocalDate.now(context.getClockProvider().getClock());
        return !fecha.isBefore(PRIMER_DIA) && !fecha.isAfter(hoy);
    }
}
