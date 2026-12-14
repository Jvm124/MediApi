package com.voll.api.domain.paciente;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Clock;
import java.time.LocalDate;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Prueba la regla de @FechaDeNacimiento (docs/adr/0019) con el mismo Hibernate Validator que usa la app, sin Spring.
 * «Hoy» lo da un reloj parado en Lima, como el de ConfiguracionDelReloj. Es un día lejano a propósito: si el
 * validador preguntara la fecha al reloj del equipo, el día de la prueba sería una fecha futura y fallaría.
 */
class FechaDeNacimientoTest {

    private static final LocalDate HOY = LocalDate.of(2030, 6, 15);

    private static ValidatorFactory fabrica;
    private static Validator validador;

    record ConFecha(@FechaDeNacimiento LocalDate fecha) {
    }

    @BeforeAll
    static void crearValidador() {
        // Las 23:30 en Lima, cuando en UTC ya es el 16: si el validador mirara la fecha UTC, mañana pasaría por hoy.
        var reloj = Clock.fixed(HOY.atTime(23, 30).atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA);
        fabrica = Validation.byDefaultProvider().configure().clockProvider(() -> reloj).buildValidatorFactory();
        validador = fabrica.getValidator();
    }

    @AfterAll
    static void cerrarValidador() {
        fabrica.close();
    }

    private boolean esValida(LocalDate fecha) {
        return validador.validate(new ConFecha(fecha)).isEmpty();
    }

    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = {"1900-01-01", "1990-03-12", "2030-06-15"})
    @DisplayName("Acepta desde el 1 de enero de 1900 hasta hoy, y hoy también: un recién nacido")
    void aceptaDe1900AHoy(LocalDate fecha) {
        assertThat(esValida(fecha)).isTrue();
    }

    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = {"1899-12-31", "2030-06-16", "2999-01-01"})
    @DisplayName("Rechaza las fechas antes de 1900 y las de mañana en adelante")
    void rechazaFueraDeRango(LocalDate fecha) {
        assertThat(esValida(fecha)).isFalse();
    }

    @Test
    @DisplayName("Rechaza null, así que la fecha es obligatoria, con un mensaje que dice el rango")
    void esObligatoria() {
        assertThat(validador.validate(new ConFecha(null)))
                .singleElement()
                .extracting(violacion -> violacion.getMessage())
                .isEqualTo("debe ser una fecha entre el 1 de enero de 1900 y hoy");
    }
}
