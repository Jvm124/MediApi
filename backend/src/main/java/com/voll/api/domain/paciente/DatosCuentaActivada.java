package com.voll.api.domain.paciente;

/**
 * La respuesta al activar la cuenta web (BUG-11): el correo con el que el paciente inicia sesión, que es el de su
 * ficha.
 */
public record DatosCuentaActivada(String correo) {
}
