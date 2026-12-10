package com.voll.api.controller;

import com.voll.api.domain.cancelacion.DatosCancelacionPedida;
import com.voll.api.domain.cancelacion.DatosPedidoDeCancelacion;
import com.voll.api.domain.cancelacion.SolicitudesDeCancelacion;
import com.voll.api.domain.consulta.*;
import com.voll.api.domain.usuario.Usuario;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/consultas")
@SecurityRequirement(name = "bearer-key")
@RequiredArgsConstructor
public class ConsultaController {

    private final ReservaDeConsultas reserva;
    private final SolicitudesDeCancelacion solicitudes;

    @PostMapping
    @PreAuthorize("hasAnyRole('PACIENTE', 'RECEPCIONISTA')")
    public ResponseEntity<DatosDetalleConsulta> reservar(
            @RequestBody @Valid DatosReservaConsulta datos,
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        var detalleConsulta = reserva.reservar(datos, usuarioLogueado);
        return ResponseEntity.ok(detalleConsulta);
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('PACIENTE')")
    public ResponseEntity<List<DatosDetalleConsulta>> listarMisConsultas(
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(reserva.listarConsultasDelPaciente(usuarioLogueado));
    }

    // Las consultas programadas de un paciente, para verlas y cancelarlas desde recepción (BUG-04). El paciente ve
    // las suyas en /me.
    @GetMapping("/paciente/{idPaciente}")
    @PreAuthorize("hasAnyRole('RECEPCIONISTA', 'ADMINISTRADOR')")
    public ResponseEntity<List<DatosDetalleConsulta>> listarConsultasDeUnPaciente(@PathVariable Long idPaciente) {
        return ResponseEntity.ok(reserva.listarConsultasDeUnPaciente(idPaciente));
    }

    // Agenda del médico: sus consultas programadas (ve al PACIENTE, no a sí mismo).
    @GetMapping("/medico")
    @PreAuthorize("hasRole('MEDICO')")
    public ResponseEntity<List<DatosDetalleConsultaMedico>> listarConsultasDelMedico(
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(reserva.listarConsultasDelMedico(usuarioLogueado));
    }

    // El médico da por atendida su consulta, desde que llega su hora: PROGRAMADA -> ATENDIDA.
    @PostMapping("/{id}/atender")
    @PreAuthorize("hasRole('MEDICO')")
    public ResponseEntity<DatosDetalleConsulta> atender(
            @PathVariable Long id,
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(reserva.atender(id, usuarioLogueado));
    }

    // El médico marca que el paciente no vino, desde 30 minutos después de la hora: PROGRAMADA -> NO_ASISTIO
    // (docs/adr/0020). Es un POST, como atender: la consulta no se borra, cambia de estado.
    @PostMapping("/{id}/no-asistio")
    @PreAuthorize("hasRole('MEDICO')")
    public ResponseEntity<DatosDetalleConsulta> marcarNoAsistio(
            @PathVariable Long id,
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(reserva.marcarNoAsistio(id, usuarioLogueado));
    }

    // Cancela, y la consulta queda CANCELADA con su motivo: no se borra. Por eso es un POST, como atender, y no un
    // DELETE, que además tendría que llevar el motivo en el cuerpo, algo que algunos proxies descartan (CAL-02).
    // El motivo lo eligen recepción y el administrador; al paciente se lo pone ReservaDeConsultas. El médico ya no
    // cancela directo: usa pedir-cancelacion (docs/adr/0021).
    @PostMapping("/{id}/cancelar")
    @PreAuthorize("hasAnyRole('PACIENTE', 'RECEPCIONISTA', 'ADMINISTRADOR')")
    public ResponseEntity<Void> cancelar(
            @PathVariable Long id,
            @RequestBody @Valid DatosCancelamientoConsulta datos,
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        reserva.cancelar(id, datos.motivo(), usuarioLogueado);
        return ResponseEntity.noContent().build();
    }

    // El médico pide cancelar una de sus consultas, con su motivo, y un administrador la aprueba o la rechaza en
    // /solicitudes-cancelacion (docs/adr/0021). Responde cómo quedó el pedido, para mostrarlo en su agenda.
    @PostMapping("/{id}/pedir-cancelacion")
    @PreAuthorize("hasRole('MEDICO')")
    public ResponseEntity<DatosCancelacionPedida> pedirCancelacion(
            @PathVariable Long id,
            @RequestBody @Valid DatosPedidoDeCancelacion datos,
            @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(solicitudes.pedir(id, datos.motivo(), usuarioLogueado));
    }
}
