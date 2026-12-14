package com.voll.api.infra.security;

import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * El secreto de los tokens se comprueba al crear el servicio, o sea, al arrancar el backend: sin él, o con uno
 * corto, el backend no arranca y dice por qué.
 */
class TokenServiceTest {

    @ParameterizedTest(name = "«{0}»")
    @ValueSource(strings = {"", "   "})
    @DisplayName("Sin JWT_SECRET, no arranca y dice que falta")
    void sinSecretoNoArranca(String vacio) {
        assertThatThrownBy(() -> new TokenService(vacio))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Falta JWT_SECRET")
                .hasMessageContaining("openssl rand -base64 48");
    }

    @Test
    @DisplayName("Con un JWT_SECRET de 31 bytes, no arranca y dice el mínimo")
    void conUnSecretoCortoNoArranca() {
        assertThatThrownBy(() -> new TokenService("a".repeat(31)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("al menos 32 bytes");
    }

    @Test
    @DisplayName("Cuenta bytes, no caracteres: 16 «ñ» son 32 bytes en UTF-8")
    void cuentaBytesNoCaracteres() {
        var servicio = new TokenService("ñ".repeat(16));

        assertThat(servicio.getSubject(servicio.generateToken(usuario()))).isEqualTo("ana@ejemplo.com");
    }

    @Test
    @DisplayName("Con 32 bytes, firma el token y lo lee de vuelta")
    void conElMinimoFirmaYLeeElToken() {
        var servicio = new TokenService("a".repeat(32));

        assertThat(servicio.getSubject(servicio.generateToken(usuario()))).isEqualTo("ana@ejemplo.com");
    }

    @Test
    @DisplayName("Un token firmado con otro secreto no vale")
    void unTokenDeOtroSecretoNoVale() {
        var token = new TokenService("a".repeat(32)).generateToken(usuario());

        assertThatThrownBy(() -> new TokenService("b".repeat(32)).getSubject(token))
                .isInstanceOf(TokenInvalidoException.class);
    }

    private static Usuario usuario() {
        return new Usuario("ana@ejemplo.com", "contraseña-encriptada", Rol.PACIENTE);
    }
}
