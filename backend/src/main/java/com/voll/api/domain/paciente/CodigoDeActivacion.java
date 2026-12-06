package com.voll.api.domain.paciente;

import java.security.SecureRandom;
import java.util.Locale;

/**
 * Crea los códigos con los que un paciente dado de alta en recepción activa su cuenta web (BUG-11). Tienen 8
 * caracteres, como K7MX3QPA, y recepción los ve en dos grupos de 4: K7MX-3QPA.
 */
final class CodigoDeActivacion {

    // Letras mayúsculas y números, sin los que se confunden al dictarlos o al leerlos: 0 y O; 1, I y L. Son 31
    // caracteres, así que hay 31^8 códigos posibles: unos 853 mil millones.
    static final String ALFABETO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    static final int LARGO = 8;

    // SecureRandom, y no Random: con unos cuantos números de Random se pueden adivinar los siguientes.
    private static final SecureRandom AZAR = new SecureRandom();

    private CodigoDeActivacion() {
    }

    static String generar() {
        var codigo = new StringBuilder(LARGO);
        for (var i = 0; i < LARGO; i++) {
            codigo.append(ALFABETO.charAt(AZAR.nextInt(ALFABETO.length())));
        }
        return codigo.toString();
    }

    // K7MX3QPA se muestra K7MX-3QPA, que se lee y se dicta mejor.
    static String paraMostrar(String codigo) {
        return codigo.substring(0, LARGO / 2) + "-" + codigo.substring(LARGO / 2);
    }

    // Lo que escribe el paciente, listo para comparar: sin espacios ni guiones, y en mayúsculas. Así «k7mx-3qpa» y
    // «K7MX 3QPA» valen lo mismo que K7MX3QPA.
    static String normalizar(String escrito) {
        return escrito.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
    }

    // Si un texto ya normalizado tiene la forma de un código: 8 caracteres del alfabeto.
    static boolean tieneFormaDeCodigo(String normalizado) {
        return normalizado.length() == LARGO
                && normalizado.chars().allMatch(caracter -> ALFABETO.indexOf(caracter) >= 0);
    }
}
