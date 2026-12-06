package com.voll.api.domain.paciente;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Prueba los códigos con los que un paciente de mostrador activa su cuenta web (BUG-11): qué caracteres usan, que no
 * se repiten y cómo se muestran.
 */
class CodigoDeActivacionTest {

    private static final int MIL = 1000;

    @Test
    @DisplayName("El alfabeto tiene 31 caracteres distintos, sin 0, O, 1, I ni L")
    void elAlfabeto() {
        assertThat(CodigoDeActivacion.ALFABETO.chars().distinct().count()).isEqualTo(31);
        assertThat(CodigoDeActivacion.ALFABETO).doesNotContain("0", "O", "1", "I", "L");
    }

    @Test
    @DisplayName("Cada código tiene 8 caracteres, y en mil códigos aparecen los 31 del alfabeto y ningún otro")
    void usaTodoElAlfabeto() {
        var vistos = new HashSet<Character>();
        for (var i = 0; i < MIL; i++) {
            var codigo = CodigoDeActivacion.generar();
            assertThat(codigo).hasSize(8);
            codigo.chars().forEach(caracter -> vistos.add((char) caracter));
        }

        var alfabeto = CodigoDeActivacion.ALFABETO.chars().mapToObj(caracter -> (char) caracter)
                .collect(Collectors.toSet());
        assertThat(vistos).isEqualTo(alfabeto);
    }

    @Test
    @DisplayName("Mil códigos seguidos son todos distintos")
    void noSeRepiten() {
        var codigos = new HashSet<String>();
        for (var i = 0; i < MIL; i++) {
            codigos.add(CodigoDeActivacion.generar());
        }

        assertThat(codigos).hasSize(MIL);
    }

    @Test
    @DisplayName("Se muestra en dos grupos de 4: K7MX3QPA queda K7MX-3QPA")
    void seMuestraEnDosGrupos() {
        assertThat(CodigoDeActivacion.paraMostrar("K7MX3QPA")).isEqualTo("K7MX-3QPA");
    }
}
