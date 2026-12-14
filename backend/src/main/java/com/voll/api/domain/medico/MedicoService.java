package com.voll.api.domain.medico;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.CancelacionPorBaja;
import com.voll.api.domain.consulta.ConsultaRepository;
import com.voll.api.domain.consulta.EstadoConsulta;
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

import java.util.List;

@Service
@RequiredArgsConstructor
public class MedicoService {

    private final MedicoRepository medicoRepository;
    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final CancelacionPorBaja cancelacionPorBaja;
    private final ConsultaRepository consultaRepository;

    @Transactional
    public DatosDetalleMedico registrar(DatosRegistroMedico datos) {
        if (usuarioRepository.existsByCorreo(datos.email())) {
            throw new ValidacionException("Ya existe un usuario con ese correo de acceso");
        }
        if (medicoRepository.existsByDocumento(datos.documento())) {
            throw new ValidacionException("Ya existe un médico con ese documento");
        }

        var medico = new Medico(datos);
        medicoRepository.save(medico);

        var usuario = new Usuario(
                datos.email(),
                passwordEncoder.encode(datos.contrasenia()),
                Rol.MEDICO
        );
        usuario.asignarMedico(medico);
        usuarioRepository.save(usuario);

        return new DatosDetalleMedico(medico);
    }

    public Page<DatosListaMedico> listar(Pageable paginacion) {
        return medicoRepository.findAllByActivoTrue(paginacion).map(DatosListaMedico::new);
    }

    public DatosDetalleMedico buscarPorId(Long id) {
        return new DatosDetalleMedico(buscarActivo(id));
    }

    public DatosDetalleMedico miPerfil(Usuario usuarioLogueado) {
        return new DatosDetalleMedico(buscarActivo(idMedicoDelToken(usuarioLogueado)));
    }

    private Medico buscarActivo(Long id) {
        var medico = medicoRepository.findById(id)
                .orElseThrow(() -> new ValidacionException("No existe un médico con el id informado"));
        if (!medico.getActivo()) {
            throw new ValidacionException("El médico está suspendido o dado de baja");
        }
        return medico;
    }

    // El administrador corrige los datos de un médico activo (docs/adr/0022). Si el médico tiene consultas
    // programadas, su especialidad no cambia: sus pacientes las reservaron con esa especialidad.
    @Transactional
    public DatosDetalleMedico actualizar(Long id, DatosActualizarMedico datos) {
        var medico = buscarActivo(id);
        if (datos.especialidad() != medico.getEspecialidad()
                && consultaRepository.existsByMedicoIdAndEstado(id, EstadoConsulta.PROGRAMADA)) {
            throw new ValidacionException("No se puede cambiar la especialidad mientras el médico tenga consultas "
                    + "programadas");
        }
        medico.actualizar(datos);
        return new DatosDetalleMedico(medico);
    }

    @Transactional
    public DatosDetalleMedico actualizarPerfil(DatosActualizarPerfilMedico datos, Usuario usuarioLogueado) {
        var medico = buscarActivo(idMedicoDelToken(usuarioLogueado));
        medico.actualizarPerfil(datos);
        return new DatosDetalleMedico(medico);
    }

    private Long idMedicoDelToken(Usuario usuario) {
        if (usuario.getMedico() == null) {
            throw new ValidacionException("El usuario autenticado no está vinculado a un médico");
        }
        return usuario.getMedico().getId();
    }

    @Transactional
    public void eliminar(Long id) {
        var medico = buscarActivo(id);
        medico.desactivar();
        // Sus consultas futuras se cancelan solas (docs/adr/0011).
        cancelacionPorBaja.deMedico(id);

        // La cuenta se da de baja junto con la ficha (BUG-05). Si ya estaba de baja, no se toca: antes, darDeBaja()
        // fallaba con una cuenta de baja y se deshacía también la baja de la ficha.
        usuarioRepository.findByMedicoId(id)
                .filter(usuario -> usuario.getEstado() != EstadoUsuario.BAJA)
                .ifPresent(Usuario::darDeBaja);
    }

    // Aqui listo los Medicos Disponibles, esto se usa cuando el paciente esta haciendo su reserva,
    // mostrandole todos los medicos disponibles
    public List<DatosMedicoSelect> listarDisponibles() {
        return medicoRepository.findByActivoTrue()
                .stream()
                .map(DatosMedicoSelect::new)
                .toList();
    }
}
