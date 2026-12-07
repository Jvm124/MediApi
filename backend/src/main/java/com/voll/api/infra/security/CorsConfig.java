package com.voll.api.infra.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class CorsConfig {

    // Las páginas que pueden llamar a la API desde el navegador salen de api.cors.origenes (CAL-03): en dev,
    // http://localhost:5173; en prod, la variable CORS_ORIGENES, con las direcciones separadas por comas.
    @Bean
    public CorsConfigurationSource corsConfigurationSource(@Value("${api.cors.origenes}") List<String> origenes) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origenes);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        // Sin cookies (allowCredentials) ni cabeceras expuestas: el frontend manda el token en la cabecera
        // Authorization y lo recibe en el cuerpo del login. Con el token en una cookie harían falta (docs/adr/0010).
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
