package com.voll.api.domain.paciente;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * La fecha de nacimiento de un paciente (docs/adr/0019): desde el 1 de enero de 1900 hasta hoy. «Hoy» es el día en
 * Lima: el validador pregunta la fecha al reloj de la aplicación (ConfiguracionDelReloj), no al del servidor.
 * <p>
 * También rechaza null, así que reemplaza a @NotNull: la fecha es obligatoria al registrarse. El frontend aplica la
 * misma regla en frontend/src/schemas/datosPersonalesSchema.ts.
 */
@Documented
@Constraint(validatedBy = ValidadorDeFechaDeNacimiento.class)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface FechaDeNacimiento {

    String message() default "debe ser una fecha entre el 1 de enero de 1900 y hoy";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
