package com.voll.api.domain.consulta.validaciones;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.DatosReservaConsulta;
import org.springframework.stereotype.Component;

import java.time.temporal.ChronoUnit;

/**
 * Cada consulta dura una hora y empieza en punto, como a las 10:00 (ADR 0015). Así, dos consultas del mismo
 * médico solo se cruzan si empiezan a la misma hora, y eso ya lo revisan
 * ValidadorMedicoConOtraConsultaEnElMismoHorario y la regla de la V9. Antes valía cualquier minuto, y un médico
 * podía tener una consulta a las 10:00 y otra a las 10:30.
 */
@Component
public class ValidadorConsultaALaHoraEnPunto implements ValidadorDeConsultas {

    @Override
    public void validar(DatosReservaConsulta datos) {
        var fecha = datos.fecha();
        // truncatedTo(HOURS) quita los minutos, los segundos y los nanosegundos: si la fecha no cambia, está en punto.
        if (!fecha.equals(fecha.truncatedTo(ChronoUnit.HOURS))) {
            throw new ValidacionException("La consulta debe empezar a una hora en punto, como las 10:00");
        }
    }
}
