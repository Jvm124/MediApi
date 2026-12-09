package com.voll.api.domain.consulta.validaciones;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.DatosReservaConsulta;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;

/**
 * La agenda llega hasta 90 días desde hoy (ADR 0015): el último día que se puede reservar es hoy más 90, según el
 * reloj de la clínica. Antes solo se pedía que la fecha fuera futura (@Future en DatosReservaConsulta), y en la
 * prueba con Docker se reservó una consulta para el año 2222.
 */
@Component
@RequiredArgsConstructor
public class ValidadorConsultaDentroDeLaAgenda implements ValidadorDeConsultas {

    // El formulario del frontend repite este número en reservarSchema.ts: si cambia, hay que cambiarlo en los dos.
    public static final int DIAS_DE_AGENDA = 90;

    // La hora de la clínica (ConfiguracionDelReloj); en las pruebas, una hora fija.
    private final Clock reloj;

    @Override
    public void validar(DatosReservaConsulta datos) {
        var ultimoDia = LocalDate.now(reloj).plusDays(DIAS_DE_AGENDA);
        if (datos.fecha().toLocalDate().isAfter(ultimoDia)) {
            throw new ValidacionException(
                    "Solo se pueden reservar consultas para los próximos " + DIAS_DE_AGENDA + " días");
        }
    }
}
