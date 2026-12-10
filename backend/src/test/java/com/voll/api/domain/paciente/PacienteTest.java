package com.voll.api.domain.paciente;

import com.voll.api.domain.ValidacionException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Prueba la fecha de nacimiento de la ficha (docs/adr/0019): la edad que se calcula con ella y cómo la completa un
 * paciente que se registró antes de que se pidiera. Sin Spring ni base de datos.
 */
class PacienteTest {

    private static final LocalDate DOCE_DE_MARZO_DE_1990 = LocalDate.of(1990, 3, 12);

    // La edad no se guarda: se calcula cada vez, así que sube sola el día del cumpleaños.
    @ParameterizedTest(name = "nacido el {0}, el {1} tiene {2} años")
    @CsvSource({
            "1990-03-12, 2026-03-11, 35",
            "1990-03-12, 2026-03-12, 36",
            "1990-03-12, 2026-12-10, 36",
            "2026-12-10, 2026-12-10, 0",
            // Quien nació un 29 de febrero cumple el 1 de marzo en los años sin 29.
            "2004-02-29, 2026-02-28, 21",
            "2004-02-29, 2026-03-01, 22",
    })
    @DisplayName("La edad son los años cumplidos: el día antes del cumpleaños todavía no sube")
    void laEdadSubeElDiaDelCumpleanios(LocalDate nacimiento, LocalDate hoy, int edad) {
        assertThat(nacidoEl(nacimiento).edadEn(hoy)).isEqualTo(edad);
    }

    @Test
    @DisplayName("Sin fecha de nacimiento no hay edad")
    void sinFechaNoHayEdad() {
        assertThat(nacidoEl(null).edadEn(LocalDate.of(2026, 12, 10))).isNull();
    }

    @Test
    @DisplayName("Un paciente sin fecha de nacimiento la completa")
    void completaLaFechaQueFalta() {
        var paciente = nacidoEl(null);

        paciente.completarFechaDeNacimiento(DOCE_DE_MARZO_DE_1990);

        assertThat(paciente.getFechaNacimiento()).isEqualTo(DOCE_DE_MARZO_DE_1990);
    }

    @Test
    @DisplayName("Mandar otra vez la misma fecha no es un error")
    void laMismaFechaOtraVez() {
        var paciente = nacidoEl(DOCE_DE_MARZO_DE_1990);

        paciente.completarFechaDeNacimiento(DOCE_DE_MARZO_DE_1990);

        assertThat(paciente.getFechaNacimiento()).isEqualTo(DOCE_DE_MARZO_DE_1990);
    }

    @Test
    @DisplayName("Una fecha ya registrada no se cambia por otra")
    void noCambiaLaFechaRegistrada() {
        var paciente = nacidoEl(DOCE_DE_MARZO_DE_1990);

        assertThatThrownBy(() -> paciente.completarFechaDeNacimiento(LocalDate.of(1991, 3, 12)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Tu fecha de nacimiento ya está registrada");
        assertThat(paciente.getFechaNacimiento()).isEqualTo(DOCE_DE_MARZO_DE_1990);
    }

    private static Paciente nacidoEl(LocalDate fecha) {
        return new Paciente(1L, "Luis Pérez", true, null, null, null, null, null, null, fecha);
    }
}
