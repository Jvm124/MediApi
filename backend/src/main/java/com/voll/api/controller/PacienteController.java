package com.voll.api.controller;

import com.voll.api.domain.paciente.*;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.infra.security.LimiteDeIntentosDeLogin;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;

@RestController
@RequestMapping("/pacientes")
@SecurityRequirement(name = "bearer-key")
@RequiredArgsConstructor
public class PacienteController {

    private final PacienteService pacienteService;
    private final LimiteDeIntentosDeLogin limiteDeIntentos;

    // Auto-registro público (crea paciente + cuenta). Debe estar permitido sin token
    // en tu SecurityFilterChain.
    @PostMapping
    public ResponseEntity<DatosDetallePaciente> registrarPaciente(
            @RequestBody @Valid DatosRegistroPaciente datos, UriComponentsBuilder uriBuilder) {
        var detalle = pacienteService.registrar(datos);
        var uri = uriBuilder.path("/pacientes/{id}").buildAndExpand(detalle.id()).toUri();
        return ResponseEntity.created(uri).body(detalle);
    }

    // Alta por mostrador (staff): crea el paciente SIN cuenta web.
    @PostMapping("/registro-staff")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'RECEPCIONISTA')")
    public ResponseEntity<DatosDetallePaciente> registrarPacientePorStaff(
            @RequestBody @Valid DatosRegistroPacientePorStaff datos, UriComponentsBuilder uriBuilder) {
        var detalle = pacienteService.registrarPorStaff(datos);
        var uri = uriBuilder.path("/pacientes/{id}").buildAndExpand(detalle.id()).toUri();
        return ResponseEntity.created(uri).body(detalle);
    }

    // Código para que un paciente de mostrador active su cuenta web (BUG-11). Solo se ve en esta respuesta.
    @PostMapping("/{id}/codigo-activacion")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'RECEPCIONISTA')")
    public ResponseEntity<DatosCodigoDeActivacion> generarCodigoDeActivacion(@PathVariable Long id) {
        return ResponseEntity.ok(pacienteService.generarCodigoDeActivacion(id));
    }

    // El paciente de mostrador activa su cuenta web con el código que le dio recepción (BUG-11). Es público, como el
    // registro: todavía no tiene cuenta. Los códigos equivocados cuentan en el límite de intentos del login (SEC-04),
    // por DNI y por IP: 5 fallos con un mismo DNI lo bloquean 15 minutos.
    @PostMapping("/activar-cuenta")
    public ResponseEntity<DatosCuentaActivada> activarCuenta(@RequestBody @Valid DatosActivarCuenta datos,
                                                             HttpServletRequest request) {
        // El DNI ocupa el lugar del correo, con «dni:» delante para no compartir contador con ningún correo.
        var dni = "dni:" + datos.documento();
        var ip = request.getRemoteAddr();
        // Con demasiados fallos recientes responde 429 sin mirar el código, aunque sea el correcto.
        limiteDeIntentos.comprobar(dni, ip);
        try {
            var cuenta = pacienteService.activarCuenta(datos);
            limiteDeIntentos.registrarAcierto(dni);
            return ResponseEntity.ok(cuenta);
        } catch (CodigoDeActivacionInvalidoException e) {
            // Solo cuenta como intento fallido un DNI o un código equivocados, no una ficha dada de baja.
            limiteDeIntentos.registrarFallo(dni, ip);
            throw e;
        }
    }

    // Recepción corrige el correo de un paciente de mostrador, si todavía no tiene cuenta web (docs/adr/0012).
    @PutMapping("/{id}/correo")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'RECEPCIONISTA')")
    public ResponseEntity<DatosDetallePaciente> corregirCorreo(@PathVariable Long id,
                                                               @RequestBody @Valid DatosCorregirCorreo datos) {
        return ResponseEntity.ok(pacienteService.corregirCorreo(id, datos));
    }

    // La lista de recepción. Con ?buscar= se filtra: solo números, por el comienzo del DNI; con letras, por una parte
    // del nombre (docs/adr/0018). Sin buscar, todos los pacientes activos.
    @GetMapping
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'RECEPCIONISTA')")
    public ResponseEntity<Page<DatosListaPaciente>> listarPacientes(
            @RequestParam(required = false) String buscar,
            @PageableDefault(size = 10, sort = {"nombre"}) Pageable paginacion) {
        return ResponseEntity.ok(pacienteService.listar(buscar, paginacion));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'RECEPCIONISTA')")
    public ResponseEntity<DatosDetallePaciente> detallarPaciente(@PathVariable Long id) {
        return ResponseEntity.ok(pacienteService.detallar(id));
    }

    // «Mi perfil»: el paciente que inició sesión ve su ficha, como el médico en GET /medicos/me (docs/adr/0017). La
    // ruta no lleva id porque el backend sabe quién es por el token: nadie pide la ficha de otro cambiando un número.
    @GetMapping("/me")
    @PreAuthorize("hasRole('PACIENTE')")
    public ResponseEntity<DatosDetallePaciente> miPerfil(@AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(pacienteService.miPerfil(usuarioLogueado));
    }

    // Y corrige su teléfono y su dirección. El nombre no, porque va con el DNI (docs/adr/0017).
    @PutMapping("/me")
    @PreAuthorize("hasRole('PACIENTE')")
    public ResponseEntity<DatosDetallePaciente> actualizarPerfil(
            @RequestBody @Valid DatosActualizarPaciente datos, @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(pacienteService.actualizarPerfil(datos, usuarioLogueado));
    }

    // Un paciente registrado antes de que se pidiera completa su fecha de nacimiento, una sola vez (docs/adr/0019).
    // Después ya no la cambia: va con su DNI, como su nombre.
    @PutMapping("/me/fecha-nacimiento")
    @PreAuthorize("hasRole('PACIENTE')")
    public ResponseEntity<DatosDetallePaciente> completarFechaDeNacimiento(
            @RequestBody @Valid DatosFechaDeNacimiento datos, @AuthenticationPrincipal Usuario usuarioLogueado) {
        return ResponseEntity.ok(pacienteService.completarFechaDeNacimiento(datos, usuarioLogueado));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'PACIENTE')")
    public ResponseEntity<Void> eliminarPaciente(
            @PathVariable Long id, @AuthenticationPrincipal Usuario usuarioLogueado) {
        pacienteService.eliminar(id, usuarioLogueado);
        return ResponseEntity.noContent().build();
    }
}
