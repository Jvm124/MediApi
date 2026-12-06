package com.voll.api;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Comprueba qué enciende cada perfil (CAL-03, docs/adr/0009). No arranca la aplicación ni usa Docker: Spring
 * solo lee application.properties y el archivo del perfil, sobre una configuración vacía.
 *
 * <p>Las propiedades de Swagger se comparan con "true" y "false", y no con un valor por defecto: si faltaran,
 * SpringDoc lo encendería.
 */
class PerfilesTest {

    // Sin controladores, ni base de datos, ni Swagger: solo las propiedades.
    @Configuration(proxyBeanMethods = false)
    static class SoloPropiedades {
    }

    @Nested
    @SpringBootTest(classes = SoloPropiedades.class, webEnvironment = SpringBootTest.WebEnvironment.NONE)
    @DisplayName("Sin perfil activo, como en tu PC, en las pruebas y en el CI")
    class SinPerfilActivo {

        @Autowired
        private Environment entorno;

        @Test
        @DisplayName("Se usa dev, con Swagger y el SQL en la consola")
        void usaDev() {
            assertThat(entorno.getActiveProfiles()).isEmpty();
            assertThat(entorno.getDefaultProfiles()).containsExactly("dev");
            assertThat(entorno.getProperty("springdoc.api-docs.enabled")).isEqualTo("true");
            assertThat(entorno.getProperty("springdoc.swagger-ui.enabled")).isEqualTo("true");
            assertThat(entorno.getProperty("spring.jpa.show-sql")).isEqualTo("true");
        }
    }

    @Nested
    @SpringBootTest(classes = SoloPropiedades.class, webEnvironment = SpringBootTest.WebEnvironment.NONE)
    @ActiveProfiles("prod")
    @DisplayName("Con SPRING_PROFILES_ACTIVE=prod, como en un servidor")
    class EnUnServidor {

        @Autowired
        private Environment entorno;

        @Test
        @DisplayName("Swagger y el SQL en la consola quedan apagados")
        void sinSwaggerNiSql() {
            assertThat(entorno.getActiveProfiles()).containsExactly("prod");
            assertThat(entorno.getProperty("springdoc.api-docs.enabled")).isEqualTo("false");
            assertThat(entorno.getProperty("springdoc.swagger-ui.enabled")).isEqualTo("false");
            assertThat(entorno.getProperty("spring.jpa.show-sql", Boolean.class, false)).isFalse();
        }
    }
}
