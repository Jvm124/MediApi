package com.voll.api.domain.consulta.validaciones;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.DatosReservaConsulta;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
@Component
public class ValidadorFueraHorarioConsultas implements ValidadorDeConsultas{
    // La clínica atiende de lunes a sábado, de 7:00 a 18:00. Cada consulta dura una hora y empieza en punto
    // (ADR 0015 y ValidadorConsultaALaHoraEnPunto), así que la última empieza a las 17:00.
    public void validar(DatosReservaConsulta datos){
        var fechaConsulta = datos.fecha();
        var domingo = fechaConsulta.getDayOfWeek().equals(DayOfWeek.SUNDAY);
        var horarioAntesDeAperturaClinica = fechaConsulta.getHour()< 7;
        var horarioAntesDeCierreClinica = fechaConsulta.getHour()>= 18;

        if(domingo || horarioAntesDeAperturaClinica || horarioAntesDeCierreClinica){
            throw new ValidacionException("La consulta queda fuera del horario de la clínica: de lunes a sábado, "
                    + "la primera a las 7:00 y la última a las 17:00");
        }
    }
}
