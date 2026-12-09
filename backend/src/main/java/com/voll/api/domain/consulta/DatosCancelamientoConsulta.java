package com.voll.api.domain.consulta;

// El cuerpo de POST /consultas/{id}/cancelar. Recepción y el administrador eligen el motivo, y ReservaDeConsultas se
// lo exige. Al paciente y al médico les pone el suyo: pueden enviar {} y, si envían otro, no se usa.
public record DatosCancelamientoConsulta(
        MotivoCancelamiento motivo
) {

}
