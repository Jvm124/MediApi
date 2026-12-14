package com.voll.api.infra.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTCreationException;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.voll.api.domain.usuario.Usuario;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;

@Service
public class TokenService {

    // HS256 pide una clave de al menos 256 bits, o sea 32 bytes (RFC 7518, sección 3.2): con una más corta, el
    // secreto se puede sacar por fuerza bruta a partir de un solo token.
    static final int BYTES_MINIMOS_DEL_SECRETO = 32;
    private static final String COMO_GENERARLO = "Genera uno en Git Bash con: openssl rand -base64 48";

    private final Algorithm algoritmo;

    // El secreto se comprueba al arrancar, como InicializadorDeAdmin hace con ADMIN_PASSWORD. Antes, con JWT_SECRET
    // vacío el backend arrancaba igual, y cada inicio de sesión daba error 500.
    public TokenService(@Value("${api.security.token.secret}") String secreto) {
        validarSecreto(secreto);
        this.algoritmo = Algorithm.HMAC256(secreto);
    }

    private static void validarSecreto(String secreto) {
        if (secreto == null || secreto.isBlank()) {
            throw new IllegalStateException("Falta JWT_SECRET, el secreto para firmar los tokens. " + COMO_GENERARLO);
        }
        // Se cuentan bytes, no caracteres: la clave de HS256 son los bytes del texto en UTF-8.
        if (secreto.getBytes(StandardCharsets.UTF_8).length < BYTES_MINIMOS_DEL_SECRETO) {
            throw new IllegalStateException(
                    "JWT_SECRET debe tener al menos " + BYTES_MINIMOS_DEL_SECRETO + " bytes. " + COMO_GENERARLO);
        }
    }

    public String generateToken(Usuario usuario) {
        try {
            return JWT.create()
                    .withIssuer("API Voll.med")
                    .withSubject(usuario.getCorreo())
                    .withExpiresAt(fechaExpiracion())
                    .sign(algoritmo);
        } catch (JWTCreationException exception){
            throw new RuntimeException("Error al generar el token JWT: "+exception);
        }
    }

    // Un Instant es un momento exacto, el mismo en cualquier zona horaria: el token dura 2 horas
    // en cualquier servidor (SEC-07).
    private Instant fechaExpiracion() {
        return Instant.now().plus(Duration.ofHours(2));
    }

    public String getSubject(String tokenJWT){
        try {
            return JWT.require(algoritmo)
                    .withIssuer("API Voll.med")
                    .build()
                    .verify(tokenJWT)
                    .getSubject();

        } catch (JWTVerificationException exception){
            throw new TokenInvalidoException("Token JWT inválido o expirado", exception);
        }
    }
}
