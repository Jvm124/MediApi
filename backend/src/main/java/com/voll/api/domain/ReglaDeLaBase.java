package com.voll.api.domain;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;

// Para saber si la base rechazó un cambio por una regla en particular, como la de V9 (un médico por horario) o la de
// V12 (una solicitud de cancelación pendiente por consulta), y avisarlo como cualquier otra validación.
public final class ReglaDeLaBase {

    private ReglaDeLaBase() {
    }

    // Busca entre las causas el error de Hibernate, que trae el nombre de la regla rota. MySQL puede ponerle delante
    // el nombre de la tabla («consultas.uk_consultas_medico_fecha»), por eso se mira cómo termina.
    public static boolean laRompe(DataIntegrityViolationException e, String regla) {
        for (Throwable causa = e; causa != null; causa = causa.getCause()) {
            if (causa instanceof ConstraintViolationException violacion) {
                var nombre = violacion.getConstraintName();
                return nombre != null && nombre.endsWith(regla);
            }
        }
        return false;
    }
}
