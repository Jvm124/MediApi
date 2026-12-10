package com.voll.api.domain.consulta;

import com.voll.api.domain.medico.Especialidad;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface ConsultaRepository extends JpaRepository<Consulta, Long> {

    // Solo cuenta las consultas con ese estado. Al reservar se pasa PROGRAMADA, porque una consulta
    // cancelada ya no ocupa el horario del médico (BUG-01).
    boolean existsByMedicoIdAndFechaAndEstado(Long idMedico, LocalDateTime fecha, EstadoConsulta estado);

    // Si el médico tiene alguna consulta con ese estado, sea cual sea su fecha. Al editar un médico se pasa
    // PROGRAMADA: con consultas programadas, su especialidad no cambia (docs/adr/0022).
    boolean existsByMedicoIdAndEstado(Long idMedico, EstadoConsulta estado);

    @Query("""
            SELECT COUNT(c) > 0 FROM Consulta c
            WHERE c.paciente.id = :idPaciente
              AND c.medico.especialidad = :especialidad
              AND c.estado = :estado
              AND c.fecha BETWEEN :inicioDia AND :finDia
            """)
    boolean pacienteTieneConsultaDeEspecialidadEnElDia(
            @Param("idPaciente") Long idPaciente,
            @Param("especialidad") Especialidad especialidad,
            @Param("estado") EstadoConsulta estado,
            @Param("inicioDia") LocalDateTime inicioDia,
            @Param("finDia") LocalDateTime finDia);

    @Query("""
            SELECT c FROM Consulta c
            JOIN FETCH c.medico
            WHERE c.paciente.id = :idPaciente
              AND c.estado = :estado
            ORDER BY c.fecha ASC
            """)
    List<Consulta> buscarProgramadasDelPaciente(@Param("idPaciente") Long idPaciente,
                                                @Param("estado") EstadoConsulta estado);

    @Query("""
            SELECT c FROM Consulta c
            JOIN FETCH c.paciente
            WHERE c.medico.id = :idMedico
              AND c.estado = :estado
            ORDER BY c.fecha ASC
            """)
    List<Consulta> buscarProgramadasDelMedico(@Param("idMedico") Long idMedico,
                                              @Param("estado") EstadoConsulta estado);

    // Las consultas que todavía no llegan, para cancelarlas cuando su médico o su paciente se suspende o se da de baja
    // (CancelacionPorBaja, docs/adr/0011).
    List<Consulta> findByMedicoIdAndEstadoAndFechaAfter(Long idMedico, EstadoConsulta estado, LocalDateTime desde);

    List<Consulta> findByPacienteIdAndEstadoAndFechaAfter(Long idPaciente, EstadoConsulta estado, LocalDateTime desde);
}
