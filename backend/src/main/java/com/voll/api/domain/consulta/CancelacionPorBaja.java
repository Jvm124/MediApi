package com.voll.api.domain.consulta;

import com.voll.api.domain.usuario.Usuario;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

/**
 * Cuando un médico o un paciente se suspende o se da de baja, sus consultas programadas que todavía no llegan se
 * cancelan solas (docs/adr/0011): un médico suspendido no puede entrar a atenderlas, y un paciente de baja ya no
 * va a venir. Las que ya pasaron no se tocan, porque el médico pudo atenderlas sin marcarlas. Al reactivar la
 * cuenta no vuelven: el paciente reserva otra vez.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CancelacionPorBaja {

    private final ConsultaRepository consultaRepository;
    private final Clock reloj;

    // La cuenta de un administrador o de recepción no tiene ficha, así que no tiene consultas.
    @Transactional
    public void deLaFichaDe(Usuario usuario) {
        if (usuario.getMedico() != null) {
            deMedico(usuario.getMedico().getId());
        }
        if (usuario.getPaciente() != null) {
            dePaciente(usuario.getPaciente().getId());
        }
    }

    @Transactional
    public void deMedico(Long idMedico) {
        var consultas = consultaRepository.findByMedicoIdAndEstadoAndFechaAfter(
                idMedico, EstadoConsulta.PROGRAMADA, LocalDateTime.now(reloj));
        consultas.forEach(consulta -> consulta.cancelar(MotivoCancelamiento.MEDICO_CANCELO));
        log.info("Se cancelaron {} consultas futuras del médico {}", consultas.size(), idMedico);
    }

    @Transactional
    public void dePaciente(Long idPaciente) {
        var consultas = consultaRepository.findByPacienteIdAndEstadoAndFechaAfter(
                idPaciente, EstadoConsulta.PROGRAMADA, LocalDateTime.now(reloj));
        consultas.forEach(consulta -> consulta.cancelar(MotivoCancelamiento.PACIENTE_DESISTIO));
        log.info("Se cancelaron {} consultas futuras del paciente {}", consultas.size(), idPaciente);
    }
}
