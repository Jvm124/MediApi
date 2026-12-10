package com.voll.api.domain.paciente;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.CancelacionPorBaja;
import com.voll.api.domain.usuario.EstadoUsuario;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.domain.usuario.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class PacienteService {

    // Cuánto sirve el código para activar la cuenta web (BUG-11), desde que recepción lo genera.
    static final Duration VIGENCIA_DEL_CODIGO = Duration.ofDays(7);

    private final PacienteRepository pacienteRepository;
    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock reloj;
    private final CancelacionPorBaja cancelacionPorBaja;

    // 1) Auto-registro web: crea Paciente + Usuario (cuenta de acceso).
    @Transactional
    public DatosDetallePaciente registrar(DatosRegistroPaciente datos) {
        if (usuarioRepository.existsByCorreo(datos.email())) {
            throw new ValidacionException("Ya existe un usuario con ese correo de acceso");
        }
        // Ninguna cuenta usa ese correo, pero una ficha sí: es de un paciente dado de alta en recepción, que todavía no
        // tiene cuenta web. Con el DNI puede ser eso o un paciente que ya tiene cuenta. Ver BUG-11.
        if (pacienteRepository.existsByEmail(datos.email())) {
            throw new ValidacionException("Ya hay un paciente con ese correo: si te registraron en recepción, pide ahí "
                    + "tu código para activar tu cuenta web");
        }
        if (pacienteRepository.existsByDocumento(datos.documento())) {
            throw new ValidacionException("Ya hay un paciente con ese DNI: si ya tienes cuenta, inicia sesión; si te "
                    + "registraron en recepción, pide ahí tu código para activar tu cuenta web");
        }

        var paciente = new Paciente(datos);
        pacienteRepository.save(paciente);

        var usuario = new Usuario(
                datos.email(),
                passwordEncoder.encode(datos.contrasenia()),
                Rol.PACIENTE
        );
        usuario.asignarPaciente(paciente);
        usuarioRepository.save(usuario);

        return new DatosDetallePaciente(paciente);
    }

    // 2) Alta por mostrador: crea SOLO el Paciente, sin cuenta web.
    @Transactional
    public DatosDetallePaciente registrarPorStaff(DatosRegistroPacientePorStaff datos) {
        if (pacienteRepository.existsByDocumento(datos.documento())) {
            throw new ValidacionException("Ya existe un paciente con ese documento");
        }
        if (pacienteRepository.existsByEmail(datos.email())) {
            throw new ValidacionException("Ya existe un paciente con ese correo");
        }

        var paciente = new Paciente(datos);
        pacienteRepository.save(paciente);
        return new DatosDetallePaciente(paciente);
    }

    // 3) Código para activar la cuenta web (BUG-11). El paciente de mostrador no tiene cuenta, y el registro web
    // rechaza su DNI porque ya existe. Recepción, que lo ve en persona con su DNI, le da este código. Solo se ve en
    // esta respuesta: en la base queda su huella BCrypt, como de las contraseñas. Generar otro reemplaza al anterior.
    @Transactional
    public DatosCodigoDeActivacion generarCodigoDeActivacion(Long id) {
        var paciente = buscarActivo(id);
        if (usuarioRepository.existsByPacienteId(id)) {
            throw new ValidacionException("Este paciente ya tiene cuenta web: puede entrar con su correo");
        }
        // Su cuenta usará el correo de la ficha, y no puede haber dos cuentas con el mismo correo.
        if (usuarioRepository.existsByCorreo(paciente.getEmail())) {
            throw new ValidacionException("El correo de este paciente ya lo usa otra cuenta");
        }

        var codigo = CodigoDeActivacion.generar();
        // Sin fracciones de segundo, que la columna DATETIME no guarda: así la respuesta dice lo mismo que la base.
        var vence = LocalDateTime.now(reloj).plus(VIGENCIA_DEL_CODIGO).truncatedTo(ChronoUnit.SECONDS);
        paciente.guardarCodigoDeActivacion(passwordEncoder.encode(codigo), vence);
        return new DatosCodigoDeActivacion(CodigoDeActivacion.paraMostrar(codigo), paciente.getEmail(), vence);
    }

    // 4) El paciente de mostrador activa su cuenta web con el código que le dio recepción (BUG-11). Si el DNI y el
    // código coinciden y el código no venció, se crea su cuenta, unida a su ficha y con el correo de la ficha. El
    // código se borra: sirve una sola vez.
    @Transactional
    public DatosCuentaActivada activarCuenta(DatosActivarCuenta datos) {
        var paciente = pacienteRepository.findByDocumento(datos.documento())
                .filter(conEseDni -> codigoCorrecto(conEseDni, datos.codigo()))
                .orElseThrow(CodigoDeActivacionInvalidoException::new);
        // Estos dos se revisan después del código, para no contarle nada de la ficha a quien no lo tiene.
        if (!paciente.getActivo()) {
            throw new ValidacionException("Tu ficha está suspendida o dada de baja: consulta en recepción");
        }
        // Recepción lo revisó al generar el código, pero desde entonces otra cuenta pudo empezar a usar ese correo.
        if (usuarioRepository.existsByCorreo(paciente.getEmail())) {
            throw new ValidacionException("El correo de tu ficha ya lo usa otra cuenta: consulta en recepción");
        }

        var usuario = new Usuario(paciente.getEmail(), passwordEncoder.encode(datos.contrasenia()), Rol.PACIENTE);
        usuario.asignarPaciente(paciente);
        usuarioRepository.save(usuario);
        paciente.borrarCodigoDeActivacion();
        return new DatosCuentaActivada(paciente.getEmail());
    }

    // 5) Recepción corrige el correo de un paciente de mostrador que todavía no tiene cuenta web (docs/adr/0012).
    // Si ya la tiene, ese correo es el de su cuenta, con el que entra, y no se cambia desde aquí. Un código que ya
    // tenga sigue sirviendo: al activar su cuenta, la cuenta usa el correo que tenga la ficha en ese momento.
    @Transactional
    public DatosDetallePaciente corregirCorreo(Long id, DatosCorregirCorreo datos) {
        var paciente = buscarActivo(id);
        if (usuarioRepository.existsByPacienteId(id)) {
            throw new ValidacionException("Este paciente ya tiene cuenta web: su correo no se cambia desde recepción");
        }
        if (pacienteRepository.existsByEmailAndIdNot(datos.email(), id)) {
            throw new ValidacionException("Ya existe un paciente con ese correo");
        }
        // Su cuenta usará este correo, y no puede haber dos cuentas con el mismo correo.
        if (usuarioRepository.existsByCorreo(datos.email())) {
            throw new ValidacionException("Ese correo ya lo usa otra cuenta");
        }

        paciente.corregirEmail(datos.email());
        return new DatosDetallePaciente(paciente);
    }

    // La lista de recepción, con su búsqueda (docs/adr/0018). Cada paciente dice si ya tiene cuenta web, para no
    // ofrecerle el código de activación a quien ya puede entrar. Las cuentas de toda la página se buscan en una sola
    // consulta.
    public Page<DatosListaPaciente> listar(String buscar, Pageable paginacion) {
        var pacientes = buscarPacientes(buscar == null ? "" : buscar.strip(), paginacion);
        var ids = pacientes.map(Paciente::getId).toList();
        var conCuenta = ids.isEmpty() ? Set.<Long>of() : usuarioRepository.idsDePacientesConCuenta(ids);
        return pacientes.map(paciente -> new DatosListaPaciente(paciente, conCuenta.contains(paciente.getId())));
    }

    // Sin texto, todos los activos. Si son solo números, es el comienzo de un DNI: «4123» encuentra 41234567. Si no,
    // es una parte del nombre: «pere» encuentra a «Luis Pérez».
    private Page<Paciente> buscarPacientes(String texto, Pageable paginacion) {
        if (texto.isEmpty()) {
            return pacienteRepository.findAllByActivoTrue(paginacion);
        }
        if (texto.matches("[0-9]+")) {
            return pacienteRepository.findAllByActivoTrueAndDocumentoStartingWith(texto, paginacion);
        }
        return pacienteRepository.findAllByActivoTrueAndNombreContainingIgnoreCase(texto, paginacion);
    }

    public DatosDetallePaciente detallar(Long id) {
        return new DatosDetallePaciente(buscarActivo(id));
    }

    // 6) «Mi perfil» (docs/adr/0017): el paciente ve su propia ficha, la de la cuenta con la que inició sesión.
    public DatosDetallePaciente miPerfil(Usuario usuarioLogueado) {
        return new DatosDetallePaciente(buscarActivo(idPacienteDelToken(usuarioLogueado)));
    }

    // Y corrige su teléfono y su dirección. El nombre no, porque va con el DNI.
    @Transactional
    public DatosDetallePaciente actualizarPerfil(DatosActualizarPaciente datos, Usuario usuarioLogueado) {
        var paciente = buscarActivo(idPacienteDelToken(usuarioLogueado));
        paciente.actualizarInformacionesPaciente(datos);
        return new DatosDetallePaciente(paciente);
    }

    // 7) Si se registró antes de que se pidiera, completa su fecha de nacimiento, una sola vez (docs/adr/0019).
    @Transactional
    public DatosDetallePaciente completarFechaDeNacimiento(DatosFechaDeNacimiento datos, Usuario usuarioLogueado) {
        var paciente = buscarActivo(idPacienteDelToken(usuarioLogueado));
        paciente.completarFechaDeNacimiento(datos.fechaNacimiento());
        return new DatosDetallePaciente(paciente);
    }

    @Transactional
    public void eliminar(Long id, Usuario usuarioLogueado) {
        if (usuarioLogueado.getRol() == Rol.PACIENTE
                && !idPacienteDelToken(usuarioLogueado).equals(id)) {
            throw new ValidacionException("No puedes dar de baja a otro paciente");
        }
        var paciente = buscarActivo(id);
        paciente.desactivar();
        // Sus consultas futuras se cancelan solas (docs/adr/0011).
        cancelacionPorBaja.dePaciente(id);

        // Si el paciente tiene cuenta, se da de baja junto con la ficha (BUG-05); si ya estaba de baja, no se toca.
        // Se usa la cuenta que devuelve el repositorio: la de la sesión la cargó el filtro de seguridad, fuera de
        // esta transacción, y sus cambios no se guardarían.
        usuarioRepository.findByPacienteId(id)
                .filter(usuario -> usuario.getEstado() != EstadoUsuario.BAJA)
                .ifPresent(Usuario::darDeBaja);
    }

    private Paciente buscarActivo(Long id) {
        var paciente = pacienteRepository.findById(id)
                .orElseThrow(() -> new ValidacionException("No existe un paciente con el id informado"));

        if (!paciente.getActivo()) {
            throw new ValidacionException("El paciente está suspendido o dado de baja");
        }
        return paciente;
    }

    // Si lo que escribió el paciente es el código que le dio recepción, y si todavía sirve. Lo que no tiene la forma
    // de un código ni se compara con su huella.
    private boolean codigoCorrecto(Paciente paciente, String escrito) {
        var codigo = CodigoDeActivacion.normalizar(escrito);
        return paciente.tieneCodigoDeActivacionVigente(LocalDateTime.now(reloj))
                && CodigoDeActivacion.tieneFormaDeCodigo(codigo)
                && passwordEncoder.matches(codigo, paciente.getCodigoActivacion());
    }

    private Long idPacienteDelToken(Usuario usuario) {
        if (usuario.getPaciente() == null) {
            throw new ValidacionException("El usuario autenticado no está vinculado a un paciente");
        }
        return usuario.getPaciente().getId();
    }
}
