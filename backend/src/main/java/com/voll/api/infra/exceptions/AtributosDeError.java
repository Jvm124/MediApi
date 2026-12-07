package com.voll.api.infra.exceptions;

import org.springframework.boot.web.error.ErrorAttributeOptions;
import org.springframework.boot.webmvc.error.DefaultErrorAttributes;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.WebRequest;

import java.util.Map;

/**
 * Lo que responde /error. Un error que ocurre fuera de los controladores (por ejemplo, en un filtro) no pasa
 * por TratadorDeErrores: el servidor lo reenvía a /error, y Spring Boot responde un JSON con timestamp,
 * status, error y path. Aquí se le suman title y detail, como en ProblemDetail, para que el frontend
 * muestre el mensaje (frontend/src/utils/getErrorMessage.ts).
 */
@Component
public class AtributosDeError extends DefaultErrorAttributes {

    static final String ERROR_DEL_SERVIDOR = "Ocurrió un error inesperado. Intenta de nuevo más tarde.";
    static final String PETICION_RECHAZADA = "No se pudo atender la petición.";

    @Override
    public Map<String, Object> getErrorAttributes(WebRequest webRequest, ErrorAttributeOptions options) {
        var atributos = super.getErrorAttributes(webRequest, options);
        var status = atributos.get("status") instanceof Integer codigo ? codigo : 500;
        atributos.put("title", atributos.get("error"));
        atributos.put("detail", status >= 500 ? ERROR_DEL_SERVIDOR : PETICION_RECHAZADA);
        return atributos;
    }
}
