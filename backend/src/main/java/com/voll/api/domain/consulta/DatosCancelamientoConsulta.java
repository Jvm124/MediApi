package com.voll.api.domain.consulta;

// El cuerpo de POST /consultas/{id}/cancelar. Recepción y el administrador eligen el motivo, y ReservaDeConsultas se
// lo exige. Al paciente le pone el suyo: puede enviar {} y, si envía otro, no se usa. El médico ya no cancela: pide
// la cancelación (docs/adr/0021).
public record DatosCancelamientoConsulta(
        MotivoCancelamiento motivo
) {

}
