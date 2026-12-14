package com.voll.api.controller;

import com.voll.api.domain.cancelacion.DatosRechazoDeCancelacion;
import com.voll.api.domain.cancelacion.DatosSolicitudDeCancelacion;
import com.voll.api.domain.cancelacion.SolicitudesDeCancelacion;
import com.voll.api.domain.usuario.Usuario;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Las solicitudes de cancelación de los médicos, que responde un administrador (docs/adr/0021). El médico las pide
// con POST /consultas/{id}/pedir-cancelacion.
@RestController
@RequestMapping("/solicitudes-cancelacion")
@SecurityRequirement(name = "bearer-key")
@RequiredArgsConstructor
public class SolicitudDeCancelacionController {

    private final SolicitudesDeCancelacion solicitudes;

    @GetMapping("/pendientes")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<List<DatosSolicitudDeCancelacion>> pendientes() {
        return ResponseEntity.ok(solicitudes.pendientes());
    }

    @GetMapping("/respondidas")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<Page<DatosSolicitudDeCancelacion>> respondidas(
            @PageableDefault(size = 10) Pageable paginacion) {
        return ResponseEntity.ok(solicitudes.respondidas(paginacion));
    }

    // Aprobar cancela la consulta: es un POST, como cancelar, porque nada se borra.
    @PostMapping("/{id}/aprobar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<DatosSolicitudDeCancelacion> aprobar(
            @PathVariable Long id,
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(solicitudes.aprobar(id, usuarioLogueado));
    }

    @PostMapping("/{id}/rechazar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<DatosSolicitudDeCancelacion> rechazar(
            @PathVariable Long id,
            @RequestBody @Valid DatosRechazoDeCancelacion datos,
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(solicitudes.rechazar(id, datos.respuesta(), usuarioLogueado));
    }
}
