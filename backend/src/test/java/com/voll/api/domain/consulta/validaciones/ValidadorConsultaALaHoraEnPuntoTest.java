package com.voll.api.domain.consulta.validaciones;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.DatosReservaConsulta;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Prueba que cada consulta empiece a una hora en punto (ADR 0015). No hace falta simular nada, porque el validador
 * solo mira la fecha.
 */
class ValidadorConsultaALaHoraEnPuntoTest {

    private static final LocalDate LUNES = LocalDate.of(2026, 11, 9);

    private final ValidadorConsultaALaHoraEnPunto validador = new ValidadorConsultaALaHoraEnPunto();

    @Test
    @DisplayName("Acepta una consulta a las 10:00 en punto")
    void aceptaEnPunto() {
        assertThatCode(() -> validador.validar(reservaPara(LUNES.atTime(10, 0))))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Rechaza una consulta a las 10:30, que se cruzaría con una de las 10:00")
    void rechazaALaMediaHora() {
        assertThatThrownBy(() -> validador.validar(reservaPara(LUNES.atTime(10, 30))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("hora en punto");
    }

    @Test
    @DisplayName("Rechaza una consulta a las 10:00 y 30 segundos")
    void rechazaConSegundos() {
        assertThatThrownBy(() -> validador.validar(reservaPara(LUNES.atTime(10, 0, 30))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("hora en punto");
    }

    private static DatosReservaConsulta reservaPara(LocalDateTime fecha) {
        return new DatosReservaConsulta(1L, 2L, fecha, null);
    }
}
