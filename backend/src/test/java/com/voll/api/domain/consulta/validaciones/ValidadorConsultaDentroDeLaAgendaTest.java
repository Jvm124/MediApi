package com.voll.api.domain.consulta.validaciones;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.DatosReservaConsulta;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Prueba la agenda de 90 días (ADR 0015) con la hora fijada: el reloj de la prueba marca siempre las 9:00 del 10 de
 * noviembre de 2026 en Lima, así que el último día que se puede reservar es el 8 de febrero de 2027.
 */
class ValidadorConsultaDentroDeLaAgendaTest {

    private static final LocalDateTime AHORA_EN_LIMA = LocalDateTime.of(2026, 11, 10, 9, 0);
    private static final LocalDate ULTIMO_DIA = LocalDate.of(2027, 2, 8);

    private final ValidadorConsultaDentroDeLaAgenda validador = new ValidadorConsultaDentroDeLaAgenda(
            Clock.fixed(AHORA_EN_LIMA.atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA));

    @Test
    @DisplayName("Acepta una consulta para mañana")
    void aceptaManiana() {
        assertThatCode(() -> validador.validar(reservaPara(AHORA_EN_LIMA.plusDays(1))))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Acepta la última consulta del último día de la agenda")
    void aceptaElUltimoDia() {
        assertThatCode(() -> validador.validar(reservaPara(ULTIMO_DIA.atTime(17, 0))))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Rechaza la primera consulta del día siguiente al último")
    void rechazaElDiaSiguiente() {
        assertThatThrownBy(() -> validador.validar(reservaPara(ULTIMO_DIA.plusDays(1).atTime(7, 0))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("próximos 90 días");
    }

    @Test
    @DisplayName("Rechaza la consulta del año 2222 que se reservó en la prueba con Docker")
    void rechazaElAnio2222() {
        assertThatThrownBy(() -> validador.validar(reservaPara(LocalDateTime.of(2222, 2, 12, 11, 0))))
                .isInstanceOf(ValidacionException.class)
                .hasMessageContaining("próximos 90 días");
    }

    private static DatosReservaConsulta reservaPara(LocalDateTime fecha) {
        return new DatosReservaConsulta(1L, 2L, fecha, null);
    }
}
