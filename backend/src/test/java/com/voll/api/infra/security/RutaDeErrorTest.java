package com.voll.api.infra.security;

import com.voll.api.domain.usuario.UsuarioRepository;
import com.voll.api.infra.exceptions.AtributosDeError;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.RequestDispatcher;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Un error que ocurre fuera de los controladores (por ejemplo, si la base de datos falla mientras
 * SecurityFilter busca al usuario del token) no pasa por TratadorDeErrores: el servidor lo reenvía a /error,
 * en lo que se llama un despacho de error. Ese reenvío no lleva la sesión. Antes, /error pedía una, así que
 * se respondía 401 en vez del error real, y el frontend cerraba la sesión del usuario.
 * MockMvc no hace el reenvío solo: la prueba lo simula con los datos que pone el servidor.
 */
@WebMvcTest(controllers = RutaDeErrorTest.ControladorDePrueba.class,
        properties = "api.security.token.secret=secreto-solo-para-pruebas-de-32-bytes-o-mas")
@Import({SecurityConfigurations.class, CorsConfig.class, TokenService.class, AtributosDeError.class,
        RutaDeErrorTest.ControladorDePrueba.class})
class RutaDeErrorTest {

    // Solo está para que @WebMvcTest no cargue los controladores de la aplicación.
    @RestController
    static class ControladorDePrueba {
        @GetMapping("/ruta-protegida")
        String rutaProtegida() {
            return "ok";
        }
    }

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private UsuarioRepository usuarioRepository;

    @Test
    @DisplayName("Un error 500 reenviado a /error llega con su código y su mensaje, sin pedir sesión")
    void error500ReenviadoLlegaConSuCodigo() throws Exception {
        mvc.perform(get("/error").with(despachoDeError(500, "/medicos")))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.title").value("Internal Server Error"))
                .andExpect(jsonPath("$.detail").value("Ocurrió un error inesperado. Intenta de nuevo más tarde."))
                .andExpect(jsonPath("$.path").value("/medicos"));
    }

    @Test
    @DisplayName("Un 400 reenviado a /error también llega con su código")
    void error400ReenviadoLlegaConSuCodigo() throws Exception {
        mvc.perform(get("/error").with(despachoDeError(400, "/consultas")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("No se pudo atender la petición."));
    }

    @Test
    @DisplayName("Pedir /error directamente sigue necesitando sesión")
    void pedirErrorDirectamenteNecesitaSesion() throws Exception {
        mvc.perform(get("/error"))
                .andExpect(status().isUnauthorized());
    }

    private static RequestPostProcessor despachoDeError(int codigo, String rutaOriginal) {
        return request -> {
            request.setDispatcherType(DispatcherType.ERROR);
            request.setAttribute(RequestDispatcher.ERROR_STATUS_CODE, codigo);
            request.setAttribute(RequestDispatcher.ERROR_REQUEST_URI, rutaOriginal);
            return request;
        };
    }
}
