package com.voll.api.domain.consulta;

import com.voll.api.domain.ReglaDeLaBase;
import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.cancelacion.SolicitudDeCancelacion;
import com.voll.api.domain.cancelacion.SolicitudDeCancelacionRepository;
import com.voll.api.domain.consulta.validaciones.ValidadorCancelamientoDeConsulta;
import com.voll.api.domain.consulta.validaciones.ValidadorDeConsultas;
import com.voll.api.domain.medico.Medico;
import com.voll.api.domain.medico.MedicoRepository;
import com.voll.api.domain.paciente.Paciente;
import com.voll.api.domain.paciente.PacienteRepository;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ReservaDeConsultas {

    // La regla de V9 (BUG-06): un médico no puede tener dos consultas programadas a la misma hora.
    private static final String REGLA_UN_MEDICO_POR_HORARIO = "uk_consultas_medico_fecha";
    private static final String SI_CANCELA_EL_MEDICO =
            "Si el médico no puede atender, pide la cancelación desde su agenda, y la aprueba un administrador";

    private final MedicoRepository medicoRepository;
    private final PacienteRepository pacienteRepository;
    private final ConsultaRepository consultaRepository;
    private final SolicitudDeCancelacionRepository solicitudRepository;
    private final List<ValidadorDeConsultas> validadores;
    private final List<ValidadorCancelamientoDeConsulta> validadorCancelamiento;
    // La hora de la clínica (ConfiguracionDelReloj); en las pruebas, una hora fija.
    private final Clock reloj;

    @Transactional
    public DatosDetalleConsulta reservar(DatosReservaConsulta datos, Usuario usuarioLogueado) {

        var paciente = resolverPaciente(datos, usuarioLogueado);

        var datosNormalizados = new DatosReservaConsulta(
                datos.idMedico(),
                paciente.getId(),
                datos.fecha(),
                datos.especialidad()
        );

        if (datosNormalizados.idMedico() != null
                && !medicoRepository.existsById(datosNormalizados.idMedico())) {
            throw new ValidacionException("No existe un médico con el id informado");
        }

        validadores.forEach(v -> v.validar(datosNormalizados));

        var medico = elegirMedico(datosNormalizados);
        if (medico == null) {
            throw new ValidacionException("No existe un médico disponible en ese horario");
        }

        var consulta = new Consulta(medico, paciente, datosNormalizados.fecha());
        guardar(consulta);
        return new DatosDetalleConsulta(consulta);
    }

    // Los validadores ya revisaron que el médico estaba libre, pero otra reserva que llegó al mismo tiempo pudo pasar
    // la misma revisión. Si esa otra se guardó primero, la base rechaza esta por la regla de V9, y se avisa como en
    // cualquier otra validación. saveAndFlush manda la consulta a la base aquí mismo, dentro del try, y no al final
    // de la transacción.
    private void guardar(Consulta consulta) {
        try {
            consultaRepository.saveAndFlush(consulta);
        } catch (DataIntegrityViolationException e) {
            if (ReglaDeLaBase.laRompe(e, REGLA_UN_MEDICO_POR_HORARIO)) {
                throw new ValidacionException("Ese horario se acaba de ocupar. Vuelve a intentarlo o elige otro.");
            }
            throw e; // cualquier otro problema con los datos sigue a TratadorDeErrores, como antes
        }
    }

    public List<DatosDetalleConsulta> listarConsultasDelPaciente(Usuario usuarioLogueado) {
        var paciente = usuarioLogueado.getPaciente();
        if (paciente == null) {
            throw new ValidacionException("Tu cuenta no tiene un registro de paciente asociado");
        }
        return programadasDelPaciente(paciente.getId());
    }

    // Las consultas programadas de cualquier paciente, para recepción y el administrador (BUG-04). Solo revisa que
    // el paciente exista, no que esté activo: así también se ven las que le queden a uno dado de baja (ver el debate
    // en docs/ideas/ideas-y-debates.md).
    public List<DatosDetalleConsulta> listarConsultasDeUnPaciente(Long idPaciente) {
        if (!pacienteRepository.existsById(idPaciente)) {
            throw new ValidacionException("No existe un paciente con el id informado");
        }
        return programadasDelPaciente(idPaciente);
    }

    // De la más próxima a la más lejana. Las canceladas y las atendidas no salen.
    private List<DatosDetalleConsulta> programadasDelPaciente(Long idPaciente) {
        return consultaRepository
                .buscarProgramadasDelPaciente(idPaciente, EstadoConsulta.PROGRAMADA)
                .stream()
                .map(DatosDetalleConsulta::new)
                .toList();
    }

    public List<DatosDetalleConsultaMedico> listarConsultasDelMedico(Usuario usuarioLogueado) {
        var medico = usuarioLogueado.getMedico();
        if (medico == null) {
            throw new ValidacionException("Tu cuenta no tiene un registro de médico asociado");
        }
        // La edad de cada paciente se calcula con el día de hoy en Lima (docs/adr/0019).
        var hoy = LocalDate.now(reloj);
        var consultas = consultaRepository.buscarProgramadasDelMedico(medico.getId(), EstadoConsulta.PROGRAMADA);
        var ultimosPedidos = ultimosPedidosDeCancelacion(consultas);
        return consultas.stream()
                .map(consulta -> new DatosDetalleConsultaMedico(consulta, hoy, ultimosPedidos.get(consulta.getId())))
                .toList();
    }

    // El último pedido de cancelación de cada consulta, si lo hay (docs/adr/0021), con una sola consulta a la base.
    // Llegan del más antiguo al más nuevo, así que el último que entra al mapa es el más reciente.
    private Map<Long, SolicitudDeCancelacion> ultimosPedidosDeCancelacion(List<Consulta> consultas) {
        if (consultas.isEmpty()) {
            return Map.of();
        }
        var ids = consultas.stream().map(Consulta::getId).toList();
        var ultimos = new HashMap<Long, SolicitudDeCancelacion>();
        solicitudRepository.findByConsultaIdInOrderByPedidaEnAscIdAsc(ids)
                .forEach(solicitud -> ultimos.put(solicitud.getConsulta().getId(), solicitud));
        return ultimos;
    }

    @Transactional
    public DatosDetalleConsulta atender(Long idConsulta, Usuario usuarioLogueado) {
        // Solo el médico asignado puede dar por atendida SU consulta.
        var consulta = consultaDelMedico(idConsulta, usuarioLogueado, "Solo puedes atender consultas asignadas a ti");

        // La consulta revisa que ya sea su hora, con la hora de la clínica.
        consulta.atender(LocalDateTime.now(reloj));
        return new DatosDetalleConsulta(consulta);
    }

    // El paciente no vino: el médico lo marca desde 30 minutos después de la hora de la consulta (docs/adr/0020).
    @Transactional
    public DatosDetalleConsulta marcarNoAsistio(Long idConsulta, Usuario usuarioLogueado) {
        // Como al atender, solo el médico asignado marca SU consulta.
        var consulta = consultaDelMedico(idConsulta, usuarioLogueado, "Solo puedes marcar consultas asignadas a ti");

        // La consulta revisa que ya hayan pasado los 30 minutos, con la hora de la clínica.
        consulta.marcarNoAsistio(LocalDateTime.now(reloj));
        return new DatosDetalleConsulta(consulta);
    }

    // La consulta con ese id, si es del médico que inició sesión. Si es de otro, el error lleva el mensaje siNoEsSuya.
    private Consulta consultaDelMedico(Long idConsulta, Usuario usuarioLogueado, String siNoEsSuya) {
        var consulta = consultaRepository.findById(idConsulta)
                .orElseThrow(() -> new ValidacionException("No existe una consulta con el id informado"));
        var medico = usuarioLogueado.getMedico();
        if (medico == null || !consulta.getMedico().getId().equals(medico.getId())) {
            throw new ValidacionException(siNoEsSuya);
        }
        return consulta;
    }

    @Transactional
    public void cancelar(Long idConsulta, MotivoCancelamiento motivoElegido, Usuario usuarioLogueado) {
        var motivo = motivoDeLaCancelacion(motivoElegido, usuarioLogueado);
        var consulta = consultaRepository.findById(idConsulta)
                .orElseThrow(() -> new ValidacionException("No existe una consulta con el id informado"));

        verificarPermisoDeCancelacion(consulta, usuarioLogueado);

        validadorCancelamiento.forEach(v -> v.validar(consulta));
        consulta.cancelar(motivo);
    }

    // El paciente no elige el motivo: es «El paciente desistió», y así nadie cancela a nombre de otro. Recepción y el
    // administrador cancelan a pedido de alguien, así que eligen el motivo, menos «El médico canceló». El médico ya no
    // cancela directo: pide la cancelación desde su agenda, y la aprueba un administrador (docs/adr/0021). Ese motivo
    // solo lo ponen esa aprobación y CancelacionPorBaja.
    private MotivoCancelamiento motivoDeLaCancelacion(MotivoCancelamiento motivoElegido, Usuario usuario) {
        return switch (usuario.getRol()) {
            case PACIENTE -> MotivoCancelamiento.PACIENTE_DESISTIO;
            case MEDICO -> throw new ValidacionException(SI_CANCELA_EL_MEDICO);
            case ADMINISTRADOR, RECEPCIONISTA -> {
                if (motivoElegido == null) {
                    throw new ValidacionException("Elige el motivo de la cancelación");
                }
                if (motivoElegido == MotivoCancelamiento.MEDICO_CANCELO) {
                    throw new ValidacionException(SI_CANCELA_EL_MEDICO);
                }
                yield motivoElegido;
            }
        };
    }

    private void verificarPermisoDeCancelacion(Consulta consulta, Usuario usuario) {
        switch (usuario.getRol()) {
            case ADMINISTRADOR, RECEPCIONISTA -> {
                // pueden cancelar cualquier consulta
            }
            case PACIENTE -> {
                var paciente = usuario.getPaciente();
                if (paciente == null
                        || !consulta.getPaciente().getId().equals(paciente.getId())) {
                    throw new ValidacionException("No puedes cancelar una consulta que no es tuya");
                }
            }
            // motivoDeLaCancelacion ya lo rechazó; esto es por si alguien cambia el orden (docs/adr/0021).
            case MEDICO -> throw new ValidacionException(SI_CANCELA_EL_MEDICO);
        }
    }

    private Paciente resolverPaciente(DatosReservaConsulta datos, Usuario usuarioLogueado) {
        if (usuarioLogueado.getRol() == Rol.PACIENTE) {
            var paciente = usuarioLogueado.getPaciente();
            if (paciente == null) {
                throw new ValidacionException("Tu cuenta no tiene un registro de paciente asociado");
            }
            return paciente;
        }

        if (datos.idPaciente() == null) {
            throw new ValidacionException("Es necesario informar el id del paciente");
        }
        return pacienteRepository.findById(datos.idPaciente())
                .orElseThrow(() -> new ValidacionException("No existe un paciente con el id informado"));
    }

    private Medico elegirMedico(DatosReservaConsulta datos) {
        if (datos.idMedico() != null) {
            return medicoRepository.getReferenceById(datos.idMedico());
        }
        if (datos.especialidad() == null) {
            throw new ValidacionException("Es necesario elegir una especialidad cuando no se elige un médico");
        }
        return medicoRepository.elegirMedicoAleatorioDisponibleEnLaFecha(
                datos.especialidad(), datos.fecha(), EstadoConsulta.PROGRAMADA);
    }
}
