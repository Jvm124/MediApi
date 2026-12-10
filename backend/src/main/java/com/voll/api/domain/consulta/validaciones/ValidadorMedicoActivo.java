package com.voll.api.domain.consulta.validaciones;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.DatosReservaConsulta;
import com.voll.api.domain.medico.MedicoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ValidadorMedicoActivo implements ValidadorDeConsultas {
    private final MedicoRepository medicoRepository;
    public void validar(DatosReservaConsulta datos){
        // El médico es opcional: sin él, ReservaDeConsultas elige uno libre de la especialidad.
        if(datos.idMedico()==null){
            return;
        }

        var medicoEstadoActivo = medicoRepository.findActivoById(datos.idMedico());
        // La ficha está inactiva cuando la cuenta del médico está suspendida o dada de baja (BUG-05). El mensaje es
        // el mismo que da MedicoService.
        if (!medicoEstadoActivo){
            throw new ValidacionException("El médico está suspendido o dado de baja");
        }
    }
}
