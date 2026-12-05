package com.voll.api.domain.paciente;

import java.time.LocalDateTime;

/**
 * Lo que recibe recepción al generar el código de un paciente (BUG-11): el código, que solo se ve aquí, el correo con
 * el que el paciente entrará a la web y hasta cuándo sirve el código, en hora de Lima.
 */
public record DatosCodigoDeActivacion(String codigo, String correo, LocalDateTime vence) {
}
