package com.voll.api.domain.paciente;

import com.voll.api.domain.ValidacionException;

/**
 * El DNI o el código para activar la cuenta web no coinciden, o el código ya venció (BUG-11). El mensaje es el mismo
 * en todos los casos, para no revelar cuál falló. PacienteController cuenta estos fallos en el límite de intentos del
 * login (SEC-04), y TratadorDeErrores responde 400, como con cualquier ValidacionException.
 */
public class CodigoDeActivacionInvalidoException extends ValidacionException {

    public CodigoDeActivacionInvalidoException() {
        super("El DNI o el código no son válidos, o el código ya venció");
    }
}
