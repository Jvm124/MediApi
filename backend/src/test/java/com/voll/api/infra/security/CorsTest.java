package com.voll.api.infra.security;

import com.voll.api.domain.usuario.UsuarioRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Prueba qué páginas pueden llamar a la API desde el navegador (CORS, CAL-03), con la cadena de seguridad real y
 * los orígenes del perfil dev. Antes de una petición con el token, el navegador pregunta con un OPTIONS (la
 * petición previa), sin el token, y solo sigue si la respuesta le da permiso a la página desde la que llama.
 */
@WebMvcTest(controllers = CorsTest.ControladorDePrueba.class,
        properties = "api.security.token.secret=secreto-solo-para-pruebas-de-32-bytes-o-mas")
@Import({SecurityConfigurations.class, CorsConfig.class, TokenService.class, CorsTest.ControladorDePrueba.class})
class CorsTest {

    private static final String RUTA = "/ruta-protegida";
    private static final String FRONTEND = "http://localhost:5173";

    @RestController
    static class ControladorDePrueba {
        @GetMapping(RUTA)
        String rutaProtegida() {
            return "ok";
        }
    }

    @Autowired
    private MockMvc mvc;

    // SecurityFilter lo necesita, aunque estas pruebas no llevan token.
    @MockitoBean
    private UsuarioRepository usuarioRepository;

    @Test
    @DisplayName("El frontend puede llamar a la API, sin cookies")
    void elFrontendPuedeLlamar() throws Exception {
        mvc.perform(options(RUTA)
                        .header(HttpHeaders.ORIGIN, FRONTEND)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, FRONTEND))
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS));
    }

    @Test
    @DisplayName("Otra página no puede llamar a la API")
    void otraPaginaNoPuede() throws Exception {
        mvc.perform(options(RUTA)
                        .header(HttpHeaders.ORIGIN, "https://otra-pagina.ejemplo.com")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }
}
