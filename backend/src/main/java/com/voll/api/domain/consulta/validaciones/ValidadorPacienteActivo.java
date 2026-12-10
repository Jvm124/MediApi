package com.voll.api.domain.consulta.validaciones;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.DatosReservaConsulta;
import com.voll.api.domain.paciente.PacienteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ValidadorPacienteActivo implements ValidadorDeConsultas{
    private final PacienteRepository pacienteRepository;
    public void validar(DatosReservaConsulta datos){
        var pacienteEstadoActivo = pacienteRepository.findActivoById(datos.idPaciente());
        // Una ficha inactiva es la de un paciente suspendido o dado de baja (BUG-05). El mensaje es el mismo que da
        // PacienteService.
        if (!pacienteEstadoActivo){
            throw new ValidacionException("El paciente está suspendido o dado de baja");
        }
    }
}
